#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/../lib/helpers.sh"
export AGENT_BROWSER_DEFAULT_TIMEOUT=12000
export AGENT_BROWSER_INIT_SCRIPTS="$E2E_ROOT/fixtures/voice-recorder.js"
assistant_click() {
  ab eval '(() => {
    const buttons = document.querySelectorAll("[data-testid=assistant] button, [data-testid=assistant-dock] button")
    const button = [...buttons].find(b => b.innerText.trim() === "'"$1"'")
    if (!button || button.disabled) throw Error("button unavailable")
    button.click()
  })()'
}
ab_begin_scenario assistant
trap 'if [[ $? != 0 ]]; then ab snapshot -i || true; ab errors || true; fi; ab_teardown' EXIT
ab network route '**/api/voice/assistant' --body '{"text":"本月各分类花了多少？","action":"query","start":"2026-05-01","end":"2026-05-31","group":"category","regular":false}'
ab network route '**/api/expenses?**' --body '[{"category":"a","date":"2026-05-01","amount":12.12},{"category":"a","date":"2026-05-02","amount":13.13}]'
ab network route "**/api/categories**" --body '[{"id":"a","name":"餐饮","type":"expense","isSystem":false}]'
ab network route '**/api/expenses/stats?**' --body '{"rows":[{"_id":"a","count":2,"cents":2525}]}'
ab_login
ab wait --load networkidle
ab wait --text '家庭助手'
ab_assert_text '最大一笔'
ab eval '(() => {
  const main = document.querySelector("main")
  const dock = document.querySelector("[data-testid=assistant-dock]")
  if (dock.querySelector("small, .prompts") || !main.querySelector(".brief .prompts")) throw Error("idle composer clutter")
  const amount = main.querySelector(".ledger .van-cell__value span")
  if (!amount || getComputedStyle(amount).color !== "rgb(22, 78, 67)") throw Error("ledger amount theme")
  const box = dock.getBoundingClientRect()
  if (box.top < main.getBoundingClientRect().bottom - 1 || box.bottom > document.querySelector(".van-tabbar").getBoundingClientRect().top + 1 || dock.scrollWidth > dock.clientWidth + 1) throw Error("dock overlap")
  return "PASS:dock"
})()'
ab click '.brief .prompts button:first-child'
ab wait --text '2 笔 · ¥25.25'
ab_assert_text '占 100%'
ab eval 'if(document.querySelector(".prompts")) throw Error("redundant prompts")'
assistant_click 按天看趋势
ab wait 500
ab eval 'if (document.querySelectorAll(".thread article").length !== 2) throw Error("missing follow-up")'
ab eval '(() => {
  const urls = performance.getEntriesByType("resource").map(e => new URL(e.name))
  if (urls.filter(u=>u.pathname.endsWith("/voice/assistant")).length !== 0) throw Error("shortcut called model")
  const q = urls.filter(u=>u.pathname.endsWith("/expenses/stats")).pop().searchParams
  if (q.get("group") !== "day" || q.get("startDate") !== new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Shanghai"}).slice(0,8)+"01") throw Error("lost date or group")
})()'
assistant_click 排除额外支出
ab wait --text '不含额外支出'
ab eval '(() => {
  const q = performance.getEntriesByType("resource").map(e=>new URL(e.name)).filter(u=>u.pathname.endsWith("/expenses/stats")).pop().searchParams
  if (q.get("group") !== "day" || q.get("isExtra") !== "false") throw Error("lost daily grouping")
})()'
assistant_click 记账偏好
ab wait --text '保存偏好'
ab eval '(() => {const el=document.querySelector("[data-testid=assistant]"); if(el.scrollWidth>el.clientWidth+1 || el.innerText.includes("保存偏好") && [...el.querySelectorAll("button")].some(b=>b.innerText==="保存偏好" && b.disabled))throw Error("layout or identity");return "PASS:mobile"})()'
ab errors
assistant_click 结束
ab network unroute '**/api/voice/assistant'
# V2 合同。核实分区和总明细使用完整入选集合。
ab network route '**/api/voice/assistant' --body '{"action":"query","text":"今年每月最高三笔","plan":{"start":"2026-01-01","end":"2026-12-22","group":"category","metric":"entries","partition":"month","limit":3}}'
ab network route '**/api/voice/ledger' --body '{"plan":{"start":"2026-01-01","end":"2026-12-22","group":"category","metric":"entries","partition":"month","limit":3},"scope":"每月分别从高到低取前 3 笔","filter":"全部支出","rows":[{"label":"一月入选","note":"2026-01","ids":["a"],"value":1200},{"label":"二月入选","note":"2026-02","ids":["b"],"value":900}],"count":2,"total":2100,"ids":["a","b"]}'
ab fill '[aria-label="向家庭助手提问"]' '今年每月最高三笔'
assistant_click 发送
ab wait --text '每月分别'
ab eval '(() => {
  const ids = link=>new URL(link.href).searchParams.getAll("entryIds").join(",")
  const rows = [...document.querySelectorAll(".thread .ledger-row a")]
  if (ids(document.querySelector(".amount-detail"))!=="a,b" || rows.map(ids).join(",")!=="a,b") throw Error("partition details")
  if (!document.querySelector(".thread").innerText.includes("21.00")) throw Error("wrong selected total")
})()'
assistant_click 结束
ab network unroute '**/api/voice/ledger'
ab network unroute '**/api/voice/assistant'
ab network unroute '**/api/expenses/stats?**'
# 旧版统计与链接兼容。新规划器真实控制器及分页由 ledger-plan.sh 覆盖。
ab network route '**/api/voice/assistant' --body '{"action":"query","text":"今年消费最大的10笔记录。","start":"2026-01-01","end":"2026-12-22","group":"category","metric":"entries","limit":10,"order":"desc"}'
rank_rows=$(node -e 'console.log(JSON.stringify({rows:Array.from({length:10},(_,i)=>({_id:String(i),category:"a",description:"消费"+(10-i),date:"2026-01-01",count:1,cents:(10-i)*100}))}))')
ab network route '**/api/expenses/stats?**' --body "$rank_rows"
ab fill '[aria-label="向家庭助手提问"]' '今年消费最大的10笔记录。'
assistant_click 发送
ab wait --text '查看入选的 10 笔'
ab eval '(() => {
  const url = performance.getEntriesByType("resource").map(e=>new URL(e.name)).filter(u=>u.pathname.endsWith("/expenses/stats")).pop()
  const p = url.searchParams
  if (p.get("group")!=="entry" || p.get("order")!=="desc" || p.get("limit")!=="10" || p.has("amountValue") || !p.get("startDate").endsWith("-01-01")) throw Error("wrong ranking query")
  const rows = [...document.querySelectorAll(".thread .ledger-row .label")]
  if (rows.length!==10 || rows.some((el,i)=>el.textContent!=="消费"+(10-i))) throw Error("wrong ranking rows")
  if (new URL(document.querySelector(".amount-detail").href).searchParams.getAll("entryIds").length!==10) throw Error("missing ranked entries")
  return "PASS:annual top ten"
})()'
ab network unroute '**/api/voice/assistant'
ab network route '**/api/voice/assistant' --body '{"action":"query","text":"只看超过五千元的","start":"2026-01-01","end":"2026-12-22","group":"category","metric":"entries","limit":10,"order":"desc","amountOperator":"gt","amountValue":5000}'
ab fill '[aria-label="向家庭助手提问"]' '只看超过五千元的'
assistant_click 发送
ab wait --text '单笔 > ¥5,000.00'
ab eval '(() => {
  const url = performance.getEntriesByType("resource").map(e=>new URL(e.name)).filter(u=>u.pathname.endsWith("/expenses/stats")).pop()
  const p = url.searchParams
  if (p.get("group")!=="entry" || p.get("limit")!=="10" || p.get("amountOperator")!=="gt" || p.get("amountValue")!=="5000") throw Error("lost follow-up filter")
})()'
assistant_click 结束
ab network unroute '**/api/expenses/stats?**'
ab network route '**/api/expenses/stats?**' --body '{"rows":[{"_id":"2026-01","count":1,"cents":2000},{"_id":"2026-02","count":2,"cents":9000}]}'
ab network unroute '**/api/voice/assistant'
ab network route '**/api/voice/assistant' --body '{"action":"query","text":"今年哪个月花得最多","start":"2026-01-01","end":"2026-12-22","group":"month","metric":"total","order":"desc","limit":1,"sort":"value"}'
ab fill '[aria-label="向家庭助手提问"]' '今年哪个月花得最多'
assistant_click 发送
ab wait --text '2026-02 ¥90.00'
ab_assert_text '所有匹配支出共 ¥110.00'
assistant_click 结束
ab network unroute '**/api/expenses/stats?**'
ab network route '**/api/expenses/stats?**' --body '{"rows":[{"_id":"a","count":1,"cents":500001}]}'
ab network unroute '**/api/voice/assistant'
ab network route '**/api/voice/assistant' --body '{"action":"query","text":"帮我看看今年超过5000块的支出。","start":"2026-01-01","end":"2026-12-21","group":"category","amountOperator":"gt","amountValue":5000}'
ab fill '[aria-label="向家庭助手提问"]' '帮我看看今年超过5000块的支出。'
assistant_click 发送
ab wait --text '1 笔 · ¥5,000.01'
ab_assert_text '单笔 > ¥5,000.00'
ab eval '(() => {
  const url = new URL(document.querySelector(".amount-detail").href)
  if (url.searchParams.get("amountOperator") !== "gt" || url.searchParams.get("amountValue") !== "5000" || url.searchParams.has("bucket")) throw Error("missing full detail filter")
})()'
assistant_click 结束
ab network unroute '**/api/voice/assistant'
ab network route '**/api/voice/assistant' --body '{"text":"午饭28，晚饭120","action":"add","items":[{"date":"2026-05-02","category":"餐饮","amount":28,"description":"午饭","tags":[],"isExtra":false},{"date":"2026-05-02","category":"餐饮","amount":120,"description":"晚饭","tags":[],"isExtra":false}]}'
ab network route '**/api/expenses' --body '{"expense":{"id":"fixture-only"}}'
ab network route '**/api/expenses/fixture-only' --body '{}'
ab fill '[aria-label="向家庭助手提问"]' '午饭28，晚饭120'
ab_assert_text '小额支出自动记入'
assistant_click 发送
ab wait --text '已记 · 05-02 餐饮 晚饭'
ab_assert_text '已记 · 05-02 餐饮 午饭'
assistant_click 改金额
ab fill '[aria-label="修改金额"]' '99'
assistant_click 保存
ab wait --text '¥99'
ab eval 'document.querySelector(".receipt button:last-child").click()'
ab wait 500
ab eval 'if(document.querySelectorAll(".receipt").length !== 1) throw Error("undo")'
ab network unroute '**/api/voice/assistant'
ab network route '**/api/voice/assistant' --body '{"text":"家电1200","action":"add","items":[{"date":"2026-05-02","category":"餐饮","amount":1200,"description":"家电","tags":[],"isExtra":false}]}'
# 快进单调时钟，验证超时只回填输入框。
ab eval 'window.clockNow=performance.now.bind(performance)'
assistant_click 语音
ab wait --text '结束发送'
ab eval 'if (!document.querySelector(".thread header button").disabled || !document.querySelector(".receipt button").disabled) throw Error("concurrent recording action")'
ab eval 'performance.now=()=>window.clockNow()+26000'
ab wait 250
ab eval 'if(!document.querySelector("[aria-label=向家庭助手提问]").placeholder.includes("剩余")) throw Error("countdown")'
ab eval 'performance.now=()=>window.clockNow()+31000'
ab wait 900
ab eval '(() => {
  delete performance.now
  if(document.querySelector("[aria-label=向家庭助手提问]").value!=="家电1200" || document.querySelectorAll(".receipt").length!==1) throw Error("timeout auto sent")
})()'
ab fill '[aria-label="向家庭助手提问"]' ''
assistant_click 语音
ab wait --text '结束发送'
assistant_click 结束发送
ab wait --text '大额 · 05-02'
ab_assert_text '确认记入'
ab eval '(() => {const el=document.querySelector("[data-testid=assistant]"); if(!el.innerText.includes("保存偏好"))throw Error("no preferences");return "PASS:preferences"})()'

# 模拟错误解析、创建响应丢失、跨标签登录变化和离开首页。创建接口仍由上方路由拦截。
ab network unroute '**/api/voice/assistant'
ab network route '**/api/voice/assistant' --body '{"text":"午饭2元","action":"add","items":[{"date":"2026-05-02","category":"餐饮","amount":2,"description":"午饭","tags":[],"isExtra":false}]}'
ab eval '(() => {
  const {open,send} = XMLHttpRequest.prototype
  window.attempts = []
  XMLHttpRequest.prototype.open = function(method,url,...args) {
    this.createExpense = method === "POST" && url.endsWith("/expenses")
    this.parseAssistant = url.endsWith("/voice/assistant")
    return open.call(this,method,url,...args)
  }
  XMLHttpRequest.prototype.send = function(body) {
    if (this.createExpense) {
      attempts.push(JSON.parse(body).clientRequestId)
      if (attempts.length === 1) return this.dispatchEvent(new Event("error"))
    }
    if (this.parseAssistant && window.pauseParse) {
      window.resumeParse = () => send.call(this,body)
      const abort = this.abort.bind(this)
      this.abort = () => { window.parseCancelled = true; abort() }
      return
    }
    return send.call(this,body)
  }
})()'
review_send() {
  ab fill '[aria-label="向家庭助手提问"]' "$1"
  assistant_click 发送
}
review_send '2个人吃饭'
ab wait --text '请核对 · 05-02'
ab eval 'if(attempts.length) throw Error("quantity auto-saved")'
review_send '午饭2元'
ab wait --text '未确认成功'
ab eval 'Array.from(document.querySelectorAll(".receipt")).find(r=>r.innerText.includes("未确认成功")).querySelector(".confirm").click()'
ab wait --fn 'window.attempts.length === 2 && !document.body.innerText.includes("未确认成功")'
ab eval 'if(!attempts[0] || attempts[0] !== attempts[1]) throw Error("retry key changed")'
ab eval 'window.pauseParse=true'
review_send '午饭2元'
ab wait --fn '!!window.resumeParse'
ab eval 'document.querySelectorAll(".van-tabbar-item")[4].click()'
ab wait --fn 'window.parseCancelled === true && location.pathname === "/more"'
ab eval 'if(attempts.length !== 2) throw Error("wrote after leaving"); window.resumeParse=null'
ab eval 'document.querySelector(".van-tabbar-item").click()'
ab wait --text '家庭助手'
ab wait --load networkidle
review_send '午饭2元'
ab wait --fn '!!window.resumeParse'
ab eval 'Object.defineProperty(document,"cookie",{configurable:true,get:()=>"access_token=other-session"}); resumeParse()'
ab wait --fn '!document.querySelector("[aria-label=向家庭助手提问]").disabled'
ab eval 'delete document.cookie; if(attempts.length !== 2) throw Error("changed session wrote expense")'
