#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/../lib/helpers.sh"
export AGENT_BROWSER_DEFAULT_TIMEOUT=12000
ab_begin_scenario dialogue
trap ab_teardown EXIT
ab_login
ab open "$E2E_BASE_URL/reports"
ab wait --load networkidle
ab eval '(() => {
 // 每阶段使用独立拦截地址，避免在同一地址反复解绑和重新注册。
 const open=XMLHttpRequest.prototype.open
 let ledger=0
 XMLHttpRequest.prototype.open=function(method,url,...args){
   if(url.endsWith("/voice/assistant"))url+="/step-"+[1,2,3,3,4,4][window.queries.length]
   if(url.endsWith("/voice/ledger"))url+="/step-"+(++ledger)
   return open.call(this,method,url,...args)
 }
 const send=XMLHttpRequest.prototype.send
 window.queries=[]
 XMLHttpRequest.prototype.send=function(body){
   if(typeof body==="string"&&body.includes("readOnly")) window.queries.push(JSON.parse(body))
   return send.call(this,body)
 }
})()'
ask_report() {
  ab fill '.ledger-question input' "$1"
  ab wait '.ledger-question button:enabled'
  ab eval 'document.querySelector(".ledger-question").requestSubmit()'
  ab wait --text "$2" || { ab errors; ab eval 'document.body.innerText.slice(0,500)'; ab eval 'window.queries.map(({pending,text,previous})=>[pending,text,!!previous?.plan])'; return 1; }
}
ab network route '**/api/voice/assistant/step-1' --body '{"action":"ask","pending":"draft-1","message":"请说明日期"}'
ask_report '我想看某个时间段的大额开销' '请说明日期'
ab network route '**/api/voice/assistant/step-2' --body '{"action":"ask","message":"仍无法确定条件，请重新完整描述查询。"}'
ask_report '选十二月' '重新完整描述查询'
ab network route '**/api/voice/assistant/step-3' --body '{"action":"query","plan":{"start":"2026-12-01","end":"2026-12-22","metric":"entries","group":"category","where":{"amount":{"op":"gt","value":230}}},"start":"2026-12-01","end":"2026-12-22","metric":"entries","group":"category"}'
ab network route '**/api/voice/ledger/step-1' --status 422 --body '{"message":"需要缩小范围"}'
ask_report '十二月单笔超过230' '分析加载失败'
ab network route '**/api/voice/ledger/step-2' --body '{"plan":{"start":"2026-12-01","end":"2026-12-22","metric":"entries","group":"category"},"scope":"单笔排行","filter":"单笔>230","rows":[],"count":0,"total":0,"ids":[]}'
ask_report '十二月单笔超过230' '单笔>230'
ab network route '**/api/voice/assistant/step-4' --body '{"action":"ask","pending":"draft-3","message":"请补充分类"}'
ask_report '再选某一类' '请补充分类'
ab eval 'document.querySelector(".ledger-message button").click()'
ab wait --fn '!document.querySelector(".ledger-message button")'
ask_report '另查一类' '请补充分类'
ab eval '(() => {
 const q=window.queries
 if(q.length!==6 || q[1].pending!=="draft-1" || q[2].pending || q[3].pending ||
   q[4].pending || !q[4].previous.plan || q[5].pending || !q[5].previous.plan)throw Error("context lost "+JSON.stringify(q.map(({pending,text,previous})=>[pending,text,!!previous?.plan])))
 return "PASS:continuation, retry, clear and cancel"
})()'
ab errors
