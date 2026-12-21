#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/../lib/helpers.sh"
export AGENT_BROWSER_DEFAULT_TIMEOUT=12000
ab_begin_scenario ledger
trap 'if [[ $? != 0 ]]; then ab snapshot -i || true; ab errors || true; fi; ab_teardown' EXIT
ab_login
ab network route '**/api/tags**' --body '[{"id":"trip","name":"旅行","color":"#A855F7"}]'
ab network route '**/api/categories**' --body '[{"id":"a","name":"餐饮","type":"expense","isSystem":false},{"id":"b","name":"交通","type":"expense","isSystem":false}]'
ab network route '**/api/expenses/stats?**' --body '{"rows":[{"_id":"a","count":1,"cents":3850}]}'
ab network route '**/api/expenses?**' --body '{"list":[{"id":"test","category":"a","date":"2026-05-01","amount":38.50,"description":"午餐","tags":[]}],"pagination":{"page":1,"pageSize":20,"total":1,"hasMore":false},"summary":{"count":1,"totalAmount":38.50}}'
ab network route '**/api/voice/assistant' --body '{"action":"query","start":"2026-05-01","end":"2026-05-01","group":"category","regular":false,"extraOnly":true,"tag":"旅行","tagId":"trip","category":"餐饮","keyword":"午餐","amountOperator":"gt","amountValue":30}'
ab open "$E2E_BASE_URL/reports"
ab wait '.bucket'
ab_assert_text '餐饮 最高'
ab network route '**/api/reports**' --body '{"expenses":{"total":850,"extraTotal":120,"normalTotal":730,"byCategory":{"a":450,"b":400},"byExtraCategory":{"b":100,"a":20},"byTag":{"trip":70},"byDate":{}},"trends":{"expenses":{"2026-05-01":350,"2026-05-02":500},"normalExpenses":{},"extraExpenses":{}}}'
ab eval 'document.querySelector(".classic").click()'
ab wait 'canvas'
ab eval '(async () => {
  const canvas = document.querySelector(".ledger-page canvas")
  const ctx = canvas.getContext("2d")
  for (let retry=0; retry<24; retry++) {
    const pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data
    let peak = 0, normal = 0
    for (let i=0; i<pixels.length; i+=16) {
      if (pixels[i]===22 && pixels[i+1]===78 && pixels[i+2]===67) peak++
      if (pixels[i]===95 && pixels[i+1]===156 && pixels[i+2]===134) normal++
    }
    if (peak>30 && normal>30) return "PASS:trend colors"
    await new Promise(resolve=>setTimeout(resolve,100))
  }
  throw Error("trend colors mismatch")
})()'
ab eval '(async () => {
  const forest = "rgb(22, 78, 67)", blue = "rgb(112, 148, 173)"
  for (let i=0; i<40; i++) {
    const colors = [...document.querySelectorAll(".ledger-page .w-3.h-3.rounded-full[style]")].map(el=>el.style.backgroundColor)
    if (colors.join("|") === [forest,blue,blue,forest,"rgb(168, 85, 247)"].join("|")) return "PASS:shared category colors and custom tag color"
    await new Promise(resolve=>setTimeout(resolve,100))
  }
  throw Error("category colors mismatch")
})()'
ab eval 'document.querySelector(".classic").click()'
ab network unroute '**/api/reports**'
ab network unroute '**/api/expenses/stats?**'
ab network route '**/api/expenses/stats?**' --body '{"rows":[{"_id":"e1","category":"a","description":"餐费","date":"2026-05-01","count":1,"cents":500001}]}'
ab eval 'document.querySelector(".analysis-prompts button:nth-child(2)").click()'
ab wait --text '餐费'
ab eval 'if(new URL(document.querySelector(".bucket").href).searchParams.get("entryIds")!=="e1")throw Error("wrong entry")'
ab network unroute '**/api/expenses/stats?**'
ab network route '**/api/expenses/stats?**' --body '{"rows":[{"_id":"2026-05","count":2,"cents":60000}]}'
ab eval 'document.querySelector(".analysis-prompts button:nth-child(3)").click()'
ab wait --text '月均 ¥100.00'
ab network unroute '**/api/expenses/stats?**'
ab network route '**/api/expenses/stats?**' --body '{"rows":[{"_id":"a","count":1,"cents":3850}]}'
ab eval 'document.querySelector(".analysis-prompts button:first-child").click()'
ab wait '.period-links'
ab_assert_text '与基期持平'
ab eval 'if(new Set(Array.from(document.querySelectorAll(".period-links a"),a=>a.href)).size!==2)throw Error("missing period links")'
ab network unroute '**/api/expenses/stats?**'
ab network unroute '**/api/voice/assistant'
ab network route '**/api/expenses/stats?**' --body '{"rows":[{"_id":"a","count":1,"cents":3000},{"_id":"b","count":1,"cents":7000}]}'
ab network route '**/api/voice/assistant' --body '{"action":"query","start":"2026-05-01","end":"2026-05-31","group":"category","category":"餐饮","regular":false,"keyword":"","metric":"total","share":true}'
ab fill '[aria-label="用自然语言查账"]' '五月餐饮占比多少'
ab eval 'document.querySelector(".ledger-question button").click()'
ab wait --text '占相同条件下全部分类的 30%'
ab_assert_text '全部分类共 ¥100.00'
ab network unroute '**/api/expenses/stats?**'
ab network unroute '**/api/voice/assistant'
ab network route '**/api/expenses/stats?**' --body '{"rows":[{"_id":"a","count":1,"cents":3850}]}'
ab network route '**/api/voice/assistant' --body '{"action":"query","start":"2026-05-01","end":"2026-05-01","group":"category","regular":false,"extraOnly":true,"tag":"旅行","tagId":"trip","category":"餐饮","keyword":"午餐","amountOperator":"gt","amountValue":30}'
ask() {
  ab fill '[aria-label="用自然语言查账"]' '五月一号旅行标签下超过30元的午餐额外支出'
  ab eval 'document.querySelector(".ledger-question button").click()'
}
ask
ab wait --text '仅额外支出'
ab_assert_text '标签「旅行」'
ab_assert_text '单笔 > ¥30.00'
ab eval '(() => {
  const url = performance.getEntriesByType("resource").map(r=>new URL(r.name)).filter(u=>u.pathname.endsWith("/expenses/stats")).pop()
  if (url?.searchParams.get("tags") !== "trip" || url.searchParams.get("isExtra") !== "true" || url.searchParams.get("amountOperator") !== "gt" || url.searchParams.get("amountValue") !== "30") throw Error("missing stats amount filter")
})()'
ab eval 'document.querySelector(".bucket").click()'
ab wait '.ledger-day'
ab_assert_url_contains 'bucket=a'
ab_assert_url_contains 'tag=trip'
ab_assert_url_contains 'extraOnly=1'
ab_assert_url_contains 'amountOperator=gt'
ab_assert_url_contains 'amountValue=30'
ab_assert_text '单笔 > ¥30.00'
ab_assert_text '平均每笔 ¥38.50'
ab eval 'document.querySelector(".selection button").click()'
ask
ab wait --text '仅额外支出'
ab wait 500
ab eval '(() => {
  const url = performance.getEntriesByType("resource").map(r => new URL(r.name)).filter(u=>u.pathname.endsWith("/expenses")).pop()
  if (!url || url.searchParams.get("amountOperator") !== "gt" || url.searchParams.get("amountValue") !== "30" || !["category","keyword","page"].every(k=>url.searchParams.has(k)) || url.searchParams.get("isExtra")!=="true" || url.searchParams.get("tags[]")!=="trip") throw Error("filter mismatch")
  return "PASS:paged filter"
})()'
ab network unroute '**/api/voice/assistant'
ab network unroute '**/api/expenses/stats?**'
ab network route '**/api/expenses/stats?**' --body '{"rows":[{"_id":"a","count":1,"cents":3000},{"_id":"b","count":1,"cents":7000}]}'
ab network route '**/api/voice/assistant' --body '{"action":"query","start":"2026-05-01","end":"2026-05-31","group":"category","category":"餐饮","regular":false,"keyword":"","metric":"total","share":true}'
ab fill '[aria-label="用自然语言查账"]' '五月餐饮占比多少'
ab eval 'document.querySelector(".ledger-question button").click()'
ab wait --text '占相同条件下全部分类的 30%'
ab network unroute '**/api/expenses/stats?**'
month=$(date +%Y-%m)
ab network route '**/api/expenses/stats?**' --body "{\"dateStats\":[{\"_id\":\"${month}-01\",\"total\":12},{\"_id\":\"${month}-02\",\"total\":8},{\"_id\":\"${month}-03\",\"total\":150}]}"
ab open "$E2E_BASE_URL/calendar"
ab wait '.heat-3'
ab_assert_text '偏高'
ab eval 'document.querySelector(".heat-3").click()'
ab wait '.daily'
ab_assert_url_contains "startDate=${month}-03"
ab open "$E2E_BASE_URL/more"
ab wait 'a[href*="tab=tags"]'
ab eval 'document.querySelector("a[href*=tags]").click()'
ab wait --text '支出标签'
ab errors

echo "== 320px 日期显示、空报表、管理入口 =="
ab set viewport 320 640
ab network unroute '**/api/expenses/stats?**'
ab network route '**/api/expenses/stats?**' --body '{"rows":[]}'
ab open "$E2E_BASE_URL/reports"
ab wait '.empty-report'
ab_assert_text '查看近一年'
ab eval 'document.querySelector(".empty-report button").click()'
ab wait --text '换个时间'
ab eval 'document.querySelector(".ledger-tabs button:last-child").click()'
check_dates() {
  ab wait '.range-bar'
  ab eval '(() => {
    const buttons = [...document.querySelectorAll(".range-bar button")]
    if (buttons.length!==3 || buttons.some(b => b.scrollWidth > b.clientWidth+1 || b.getBoundingClientRect().right > innerWidth)) throw Error("date clipped")
    return "PASS:dates"
  })()'
}
check_dates
ab open "$E2E_BASE_URL/expenses"
ab wait 'details.filters'
ab eval 'document.querySelector("details.filters").open=true'
check_dates
ab eval 'document.querySelector(".periods button:nth-child(3)").click()'
ab eval 'if(document.querySelector("details.filters").open) throw Error("preset did not apply")'
ab open "$E2E_BASE_URL/calendar"
check_dates
ab eval 'document.querySelector(".steps button:nth-child(2)").click()'
ab wait 500
ab eval 'if(document.querySelectorAll(".months section").length!==1)throw Error("month navigation failed")'
ab open "$E2E_BASE_URL/categories"
ab wait '.manager-name'
ab fill '[aria-label="搜索分类"]' '找不到的测试分类'
ab wait --text '没有匹配的分类'
ab fill '[aria-label="搜索分类"]' '餐饮'
ab wait '.manager-options'
ab eval 'document.querySelector(".manager-options").click()'
ab wait '.manager-sheet'
ab wait 500
ab eval '(() => {
  const b = document.querySelector(".manager-sheet button")
  const rect = b.getBoundingClientRect()
  if (!b.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2))) throw Error("menu blocked")
  return "PASS:menu"
})()'
ab eval 'document.querySelector(".manager-sheet button:nth-child(2)").click()'
ab wait '[data-testid=category-save]'
ab wait 500
ab eval '(() => {
  const sheet = document.querySelector(".manager-editor")
  if(sheet.querySelector("input").value !== "餐饮") throw Error("wrong category")
  sheet.querySelector("[aria-label=关闭编辑]").click()
})()'
ab wait 500
ab eval 'if(document.querySelector(".manager-editor")?.offsetHeight) throw Error("editor remained open")'
