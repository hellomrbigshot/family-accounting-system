#!/usr/bin/env bash
# shellcheck disable=SC1091
set -euo pipefail

E2E_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROJECT_ROOT="$(cd "$E2E_ROOT/.." && pwd)"

if [[ -f "$E2E_ROOT/config.env" ]]; then
  # shellcheck source=/dev/null
  set -a
  source "$E2E_ROOT/config.env"
  set +a
fi

: "${E2E_BASE_URL:=http://localhost:5180}"
: "${E2E_ROOM_NUMBER:=888888}"
: "${E2E_PASSWORD:=123456}"
: "${E2E_DEVICE:=iPhone 15}"

NODE_BIN="$(command -v node || true)"
AB_JS="$PROJECT_ROOT/node_modules/agent-browser/bin/agent-browser.js"

ab() {
  if [[ -n "$NODE_BIN" && -f "$AB_JS" ]]; then
    "$NODE_BIN" "$AB_JS" "$@"
  else
    npx agent-browser "$@"
  fi
}

ab_close() {
  ab close >/dev/null 2>&1 || true
  sleep 0.5
}

ab_begin_scenario() {
  local id="${1:-run}"
  ab close --all >/dev/null 2>&1 || true
  export AGENT_BROWSER_SESSION="e2e-${id}-$$"
  sleep 1
  ab set device "$E2E_DEVICE"
}

ab_teardown() {
  ab close --all >/dev/null 2>&1 || true
}

ab_login() {
  ab open "$E2E_BASE_URL/login"
  ab wait --load networkidle
  ab find placeholder "请输入房间号" fill "$E2E_ROOM_NUMBER"
  ab find placeholder "请输入密码" fill "$E2E_PASSWORD"
  ab find role button click --name "登录"
  ab wait --text "本月总览"
}

ab_logout() {
  ab open "$E2E_BASE_URL/more"
  ab wait --load networkidle
  ab eval '(() => { const btn = [...document.querySelectorAll("button")].find(b => b.textContent.includes("退出登录")); btn?.click() })()'
  ab wait 1500
  ab eval '(() => {
    for (const selector of [".logout", ".van-dialog__confirm"]) {
      if (getComputedStyle(document.querySelector(selector)).color !== "rgb(22, 78, 67)") throw Error("logout theme: " + selector)
    }
    return "PASS:logout theme"
  })()'
  ab eval '(() => { const dlg = document.querySelector("[role=dialog]"); const btn = dlg ? [...dlg.querySelectorAll("button")].find(b => b.textContent.trim() === "确认") : null; btn?.click() })()'
  ab wait 2000
  ab get url | grep -q '/login'
}

ab_open_mobile() {
  ab open "$1"
  ab wait --load networkidle
}

ab_assert_text() {
  local text="$1"
  ab eval "document.body.innerText.includes('$text') ? 'PASS:$text' : (() => { throw new Error('missing text: $text') })()"
}

# 支出页统计徽章：总计: ¥xxx · N 笔（Issue #40 / expenses AC-7）
ab_assert_expense_stats_badge() {
  ab eval "(() => {
    const badge = [...document.querySelectorAll('span')]
      .map(s => s.textContent?.trim())
      .find(t => t && t.includes('总计') && t.includes('笔'));
    if (!badge || !/总计:\\s*¥[\\d,]+(?:\\.\\d+)?\\s*·\\s*\\d+\\s*笔/.test(badge)) {
      throw new Error('invalid expense stats badge: ' + (badge || 'missing'));
    }
    return 'PASS:' + badge;
  })()"
}

# 支出页虚拟列表容器（Issue #3）— 有数据时必须挂载；条数较多时渲染行应少于总数
ab_assert_expense_virtual_list() {
  ab eval "(() => {
    const badge = [...document.querySelectorAll('span')]
      .map(s => s.textContent?.trim())
      .find(t => t && t.includes('总计') && t.includes('笔'));
    const countMatch = badge && badge.match(/·\\s*(\\d+)\\s*笔/);
    const count = countMatch ? Number(countMatch[1]) : 0;
    const virtual = document.querySelector('[data-testid=\"expense-virtual-list\"]');
    if (count > 0) {
      if (!virtual) throw new Error('missing expense virtual list when count=' + count);
      const rendered = virtual.querySelectorAll('[data-index]').length;
      // 视口通常装不下 8+ 行完整支出卡片，用于兜底 AC-9
      if (count >= 8 && rendered >= count) {
        throw new Error('virtual list rendered too many rows: rendered=' + rendered + ' count=' + count);
      }
      return 'PASS:virtual-list count=' + count + ' rendered=' + rendered;
    }
    const emptyHint = document.body.innerText.includes('还没有支出')
      || document.body.innerText.includes('这段时间还没有支出')
      || document.body.innerText.includes('没找到相关支出')
      || document.body.innerText.includes('当前筛选暂无结果');
    if (emptyHint || count === 0) return 'PASS:empty-list-skip-virtual';
    throw new Error('missing expense virtual list container');
  })()"
}

ab_assert_url_contains() {
  local path="$1"
  ab get url | grep -q "$path"
  echo "PASS:url contains $path"
}

ab_tab() {
  ab find text "$1" click
}

ab_screenshot() {
  local name="$1"
  mkdir -p "$E2E_ROOT/artifacts"
  ab screenshot "$E2E_ROOT/artifacts/${name}.png"
}

# DEV E2E bridge（frontend/src/e2e/bridge.ts）
ab_e2e_invoke() {
  local handler="$1"
  ab eval "(async () => { const r = await window.__FAS_E2E__.invoke('${handler}'); return typeof r === 'string' ? r : (r ?? 'ok'); })()"
}

ab_e2e_invoke_arg() {
  local handler="$1"
  local arg="$2"
  ab eval "(async () => { await window.__FAS_E2E__.invoke('${handler}', ${arg}); return 'ok'; })()"
}

ab_e2e_invoke2() {
  local handler="$1"
  local arg1="$2"
  local arg2="$3"
  ab eval "(async () => { await window.__FAS_E2E__.invoke('${handler}', ${arg1}, ${arg2}); return 'ok'; })()"
}

ab_e2e_create_expense() {
  local mark="$1"
  local amount="${2:-12.34}"
  local date="${3:-$(date +%Y-%m-%d)}"
  ab eval "(async () => {
    const category = await window.__FAS_E2E__.invoke('meta.firstExpenseCategoryId');
    if (!category) throw new Error('no expense category');
    await window.__FAS_E2E__.invoke('home.createExpense', {
      category,
      amount: '${amount}',
      description: '${mark}',
      date: '${date}'
    });
    return category;
  })()"
}

ab_click_testid() {
  ab click "[data-testid=\"$1\"]"
}

ab_confirm_dialog() {
  ab eval "(() => { const dlg = document.querySelector('[role=dialog]') || document.querySelector('.van-dialog'); const btn = dlg && [...dlg.querySelectorAll('button')].find(b => b.textContent.trim() === '确认'); btn?.click(); return !!btn; })()"
  ab wait 1500
}

ab_swipe_reveal() {
  local text="$1"
  ab eval "(() => { const cell = [...document.querySelectorAll('.van-swipe-cell')].find(c => c.textContent.includes('${text}')); if (!cell) throw new Error('missing swipe cell: ${text}'); const wrap = cell.querySelector('.van-swipe-cell__wrapper'); if (wrap) wrap.style.transform = 'translate3d(-140px, 0, 0)'; return true; })()"
}

ab_swipe_action() {
  local text="$1"
  local action="$2"
  ab_swipe_reveal "$text"
  ab wait 300
  ab eval "(() => { const cell = [...document.querySelectorAll('.van-swipe-cell')].find(c => c.textContent.includes('${text}')); const btn = cell && [...cell.querySelectorAll('*')].find(e => e.textContent.trim() === '${action}'); btn?.click(); return !!btn; })()"
}

# 每个场景脚本结束时关闭浏览器，避免 daemon 堆积
trap ab_teardown EXIT

# 移动端真实 main 滚动：到达最后一条，再返回首条；不依赖 DEV bridge。
ab_assert_expense_scroll() {
  ab eval '(async () => {
    const main = document.querySelector("main")
    const list = document.querySelector("[data-testid=expense-virtual-list]")
    if (!main) throw new Error("missing main scroll container")
    if (!list) return "PASS:empty-list-skip-scroll"
    const badge = [...document.querySelectorAll("span")].find(e => /·\s*\d+\s*笔/.test(e.textContent))
    const count = Number(badge.textContent.match(/·\s*(\d+)\s*笔/)[1])
    const pause = () => new Promise(resolve => setTimeout(resolve, 200))
    let reached = false
    for (let step = 0; step < 100; step++) {
      main.scrollTop = Math.min(main.scrollTop + main.clientHeight * 0.7, main.scrollHeight)
      await pause()
      const last = list.querySelector(`[data-index="${count - 1}"]`)
      const hostRect = main.getBoundingClientRect()
      const lastRect = last?.getBoundingClientRect()
      if (lastRect && lastRect.bottom <= hostRect.bottom && lastRect.top >= hostRect.top
        && document.body.innerText.includes("已显示全部")) {
        reached = true
        break
      }
    }
    if (!reached) throw new Error("cannot scroll to final expense: count=" + count)
    if (count > 20 && list.querySelectorAll("[data-index]").length >= count) {
      throw new Error("virtualization lost after scrolling")
    }
    const pages = performance.getEntriesByType("resource")
      .map(entry => new URL(entry.name))
      .filter(url => url.pathname.endsWith("/expenses") && url.searchParams.has("page"))
      .map(url => url.searchParams.get("page"))
    if (new Set(pages).size !== pages.length) throw new Error("duplicate pagination requests: " + pages)
    const tabbar = document.querySelector(".van-tabbar").getBoundingClientRect()
    if (tabbar.bottom > innerHeight + 1 || tabbar.top < 0) throw new Error("tabbar outside viewport")
    main.scrollTop = 0
    await pause()
    if (!list.querySelector("[data-index=\"0\"]")) throw new Error("first row missing after scrolling back")
    return "PASS:main-scroll final-row=" + (count - 1) + " back-to-first tabbar-visible"
  })()'
}
