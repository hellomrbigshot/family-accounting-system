#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/../lib/helpers.sh"
export AGENT_BROWSER_DEFAULT_TIMEOUT=10000
ab_begin_scenario ledger-refresh
trap 'if [[ $? != 0 ]]; then ab errors; ab eval "document.body.innerText.slice(0,450)"; fi; ab_teardown' EXIT
ab_login
ab network route '**/api/tags**' --body '[{"id":"trip","name":"旅行","color":"#A855F7"}]'
ab network route '**/api/categories**' --body '[{"id":"a","name":"餐饮","type":"expense","isSystem":false}]'
ab network route '**/api/expenses?**' --body '{"list":[],"pagination":{"page":1,"pageSize":20,"total":0,"hasMore":false},"summary":{"count":0,"totalAmount":0}}'
ab open "$E2E_BASE_URL/expenses?source=tag&tag=trip"
ab wait --load networkidle
ab eval '(() => {
  const {open,send}=XMLHttpRequest.prototype
  window.requests={questions:[],ledgers:[],details:[]}
  XMLHttpRequest.prototype.open=function(method,url,...rest){
    this.question=url.endsWith("/voice/assistant")
    this.ledger=url.endsWith("/voice/ledger")
    if(this.ledger) url+="/"+requests.ledgers.length
    if(method==="DELETE"||method==="PUT"||method==="POST"&&url.endsWith("/expenses")) url="/api/mock-write"
    if(url.includes("/expenses?")&&url.includes("entryIds")){
      requests.details.push(url)
      url="/api/mock-list/"+requests.ledgers.length
    }
    return open.call(this,method,url,...rest)
  }
  XMLHttpRequest.prototype.send=function(body){
    if(this.question)requests.questions.push(JSON.parse(body))
    if(this.ledger)requests.ledgers.push(JSON.parse(body))
    return send.call(this,body)
  }
})()'
plan='{"start":"2026-05-01","end":"2026-05-31","group":"category","metric":"total","where":{"tag":"旅行"}}'
ab network route '**/api/voice/assistant' --body "{\"action\":\"query\",\"plan\":$plan}"
ab network route '**/api/mock-write' --body '{}'
for i in 0 1 2; do
  total=$((100-50*i))
  count=1
  list="[{\"id\":\"test\",\"category\":\"a\",\"date\":\"2026-05-01\",\"amount\":$total,\"description\":\"午餐\",\"tags\":[\"trip\"],\"isExtra\":false}]"
  if [[ $i == 2 ]]; then count=0; list='[]'; fi
  ab network route "**/api/voice/ledger/$i" --body "{\"plan\":$plan,\"count\":$count,\"total\":$((total*100)),\"ids\":[\"set$i\"],\"scope\":\"合计\",\"filter\":\"旅行\",\"rows\":[]}"
  ab network route "**/api/mock-list/$((i+1))" --body "{\"list\":$list,\"pagination\":{\"page\":1,\"pageSize\":20,\"total\":$count,\"hasMore\":false},\"summary\":{\"count\":$count,\"totalAmount\":$total}}"
done
ab fill '.ledger-question input' '一共花了多少'
ab eval 'document.querySelector(".ledger-question").requestSubmit()'
ab wait --text '总计: ¥100.00'
ab eval 'document.querySelector(".van-swipe-cell__right .cursor-pointer").click()'
ab wait '[data-testid=expense-save]'
ab eval 'document.querySelector("[data-testid=expense-save]").click()'
ab wait --text '总计: ¥50.00'
ab eval 'if(!document.querySelector(".headline").innerText.includes("50.00"))throw Error("stale edit")'
ab eval 'document.querySelectorAll(".van-swipe-cell__right .cursor-pointer")[1].click()'
ab wait '.van-dialog__confirm'
ab eval 'document.querySelector(".van-dialog__confirm").click()'
ab wait --text '总计: ¥0.00'
ab eval '(() => {
  const {questions,ledgers,details}=requests
  if(questions.length!==1||questions[0].previous.tagId!=="trip")throw Error("tag or extra model request")
  if(ledgers.length!==3 || ledgers.some(r=>r.plan.where.tag!=="旅行")) throw Error("lost plan")
  if(details.length!==3 || details.some((url,i)=>!url.includes("set"+i)))throw Error("stale IDs")
  if(document.querySelector(".headline h2").innerText!=="¥0.00")throw Error("stale deletion")
  return "PASS:tag, edit and delete"
})()'
ab errors
