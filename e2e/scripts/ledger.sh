#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/../lib/helpers.sh"
export AGENT_BROWSER_DEFAULT_TIMEOUT=12000
ab_begin_scenario ledger
trap 'if [[ $? != 0 ]]; then ab snapshot -i || true; ab errors || true; fi; ab_teardown' EXIT
ab_login
ab network route '**/api/categories**' --body '[{"id":"a","name":"餐饮","type":"expense","isSystem":false}]'
ab network route '**/api/expenses/stats?**' --body '{"rows":[{"_id":"a","count":1,"cents":3850}]}'
ab network route '**/api/expenses?**' --body '{"list":[{"id":"test","category":"a","date":"2026-05-01","amount":38.50,"description":"午餐","tags":[]}],"pagination":{"page":1,"pageSize":20,"total":1,"hasMore":false},"summary":{"count":1,"totalAmount":38.50}}'
ab network route '**/api/voice/assistant' --body '{"action":"query","start":"2026-05-01","end":"2026-05-01","group":"category","regular":true,"category":"餐饮","keyword":"午餐"}'
ab open "$E2E_BASE_URL/reports"
ab wait '.bucket'
ab_assert_text '餐饮 最高'
ask() {
  ab fill '[aria-label="用自然语言查账"]' '五月一号午餐花费'
  ab eval 'document.querySelector(".ledger-question button").click()'
}
ask
ab wait --text '不含额外支出'
ab eval 'document.querySelector(".bucket").click()'
ab wait '.ledger-day'
ab_assert_url_contains 'bucket=a'
ab_assert_text '平均每笔 ¥38.50'
ab eval 'document.querySelector(".selection button").click()'
ask
ab wait --text '仅日常'
ab wait 500
ab eval '(() => {
  const url = performance.getEntriesByType("resource").map(r => new URL(r.name)).filter(u=>u.pathname.endsWith("/expenses")).pop()
  if (!url || !["category","keyword","page"].every(k=>url.searchParams.has(k)) || url.searchParams.get("isExtra")!=="false") throw Error("filter mismatch")
  return "PASS:paged filter"
})()'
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
