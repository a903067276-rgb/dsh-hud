window.__ModuleLoader__.load({
  id: "dsh-hud",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    let react = require("react");

    const inject = ["slots"];
    // 显示方式（v1.9.6）：window = 官方会话面板下方的独立窗口（默认）；sidebar = 旧右侧栏标签页。
    const DISPLAY_MODE_KEY = "dsh-hud-display-mode";
    const readDisplayMode = () => {
      try { return window.localStorage.getItem(DISPLAY_MODE_KEY) === "sidebar" ? "sidebar" : "window"; }
      catch (error) { return "window"; }
    };
    const writeDisplayMode = (value) => {
      try { window.localStorage.setItem(DISPLAY_MODE_KEY, value === "sidebar" ? "sidebar" : "window"); }
      catch (error) { /* ignore */ }
    };

    // conversation.input.left seat 把当前 sessionId / 投影写进这里，同时渲染输入框的 HUD 开关小按钮；
    // shell.overlay 的 HUD 窗口读它。（shell.overlay 是 root 级 seat，没有 sessionId / useProjection。）
    let sessionInfo = { sessionId: null, modelUsage: null, tokenUsage: null, sessionStats: null, contextPressure: null, contextBreakdown: null, planActive: false, hudOpen: true };
    const sessionListeners = new Set();
    const getSessionInfo = () => sessionInfo;
    function subscribeSession(listener) {
      sessionListeners.add(listener);
      return () => { sessionListeners.delete(listener); };
    }
    function emitSession(patch) {
      sessionInfo = { ...sessionInfo, ...patch };
      for (const listener of sessionListeners) listener();
    }
    const currentSessionOf = (props, info) => {
      const direct = props && typeof props.sessionId === "string" && props.sessionId !== "" ? props.sessionId : undefined;
      const hook = props && typeof props.useSessions === "function" ? props.useSessions((s) => s && s.current) : undefined;
      if (direct !== undefined) return direct;
      if (typeof hook === "string" && hook !== "") return hook;
      if (info && typeof info.sessionId === "string" && info.sessionId !== "") return info.sessionId;
      return "";
    };
    // ── 官方线性 SVG 图标（2026-08-19 UI 规范化：16 viewBox / stroke=currentColor / 1.5 线宽圆头，对齐官方 Icon*Outline 风格，不用 emoji）──
    // 行业通用图标（feather 标准路径：git-branch / server / zap，16 viewBox 缩放）
    const ICON_GIT = ["M6 3v9a3 3 0 0 0 3 3h3", "M12 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", "M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", "M18 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"];
    const ICON_SERVER = ["M3.5 3.5h9v5h-9z", "M3.5 11.5h9v5h-9z", "M6 6v0M6 14v0"];
    const ICON_SKILLS = ["M13 2L3.5 14h6.5l-1 8 9.5-12h-6.5z"];
    const ICON_GAUGE = ["M13.5 9.5a5.5 5.5 0 1 0-11 0", "M8 9.5l3.2-3.2", "M8 9.5a.9.9 0 1 0 .01 0z"];
    const ICON_MODEL = ["M8 1.8l1.5 4.2 4.2 1.5-4.2 1.5L8 13.2 6.5 9 2.3 7.5l4.2-1.5z"];
    const ICON_HISTORY = ["M13.5 8a5.5 5.5 0 1 1-1.6-3.9", "M13.5 2.5v3h-3", "M8 4.7V8l2.2 1.4"];
    const ICON_REFRESH = ["M13.5 8a5.5 5.5 0 1 1-1.6-3.9", "M13.5 2.5v3h-3"];
    // 状态行图标（2026-08-21，界面图标不用 emoji，全部线性 SVG）
    const ICON_GEAR = ["M8 2v1.6", "M8 12.4V14", "M2 8h1.6", "M12.4 8H14", "M3.7 3.7l1.2 1.2", "M11.1 11.1l1.2 1.2", "M12.3 3.7l-1.2 1.2", "M4.9 11.1l-1.2 1.2", "M8 5.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z"];
    const ICON_WALLET = ["M2.5 5.5V11a1.5 1.5 0 0 0 1.5 1.5h8.5A1.5 1.5 0 0 0 14 11V6a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 1 2.5 3 1.5 1.5 0 0 1 4 1.5h7", "M10.5 8.6a1 1 0 1 0 2 0 1 1 0 0 0-2 0z"];
    const ICON_CHECKLIST = ["M3 3h10a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 13 13H3a1.5 1.5 0 0 1-1.5-1.5v-7A1.5 1.5 0 0 1 3 3z", "M6 6.5h4", "M6 9h4", "M6 11.5h2"];
    const ICON_WARN = ["M8 2.5L14.5 13.5h-13z", "M8 6.5v3.5", "M8 11.7v.3"];
    const icon = (paths, size, color) => react.createElement("svg", {
      width: size || 13, height: size || 13, viewBox: "0 0 16 16", fill: "none",
      stroke: color || "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round",
      style: { flexShrink: 0, verticalAlign: "-2px" },
    }, paths.map((d, i) => react.createElement("path", { key: i, d: d })));

    // 解析：换行/逗号都认（逗号只为兼容旧 localStorage），去空白去空行
    const parseRepos = (raw) => raw ? raw.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean) : [];
    const readExtraRepos = () => {
      try {
        return parseRepos(window.localStorage.getItem("dsh-hud-repos")).join("\n");
      } catch (error) { return ""; }
    };
    const writeExtraRepos = (value) => {
      try { window.localStorage.setItem("dsh-hud-repos", parseRepos(value).join("\n")); } catch (error) { /* ignore */ }
    };

    // ── 官方设置卡片壳（2026-09-02，视觉对齐 dsh 0.1.2 host PluginCard；key 须与宿主命名空间一致）──
    // 官方 settings-plugins 卡片同款（2026-09-10 对齐）：.5px 发丝边框 / 16px 圆角 / 头部 14px 16px，
    // 卡片体 margin 0 16px；字段区（field）= 13px 标签 + 控件 + 发丝分隔线，与官方设置页一致。
    const CARD_CSS = [
      ".dsh-hud-card{list-style:none;border:.5px solid var(--dsw-alias-border-l4);background:var(--dsw-alias-bg-layer-3);border-radius:16px;transition:border-color .16s,background .16s}",
      ".dsh-hud-card:hover{border-color:var(--dsw-alias-label-dimmed)}",
      ".dsh-hud-card-open{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-label-dimmed)}",
      ".dsh-hud-card-head{appearance:none;width:100%;font:inherit;color:inherit;text-align:left;cursor:pointer;background:none;border:0;border-radius:12px;display:flex;align-items:center;gap:12px;padding:14px 16px}",
      ".dsh-hud-card-head:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}",
      ".dsh-hud-card-headtext{display:flex;flex-direction:column;flex:1;min-width:0;gap:4px}",
      ".dsh-hud-card-name{color:var(--dsw-alias-label-primary);font-size:15px;font-weight:600;line-height:1.4}",
      ".dsh-hud-card-desc{color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:1.5}",
      ".dsh-hud-card-chevron{color:var(--dsw-alias-label-tertiary);flex:none;transition:transform .16s}",
      ".dsh-hud-card-open .dsh-hud-card-chevron{transform:rotate(180deg)}",
      ".dsh-hud-card-body{border-top:.5px solid var(--dsw-alias-border-l2);margin:0 16px;padding-bottom:8px}",
      ".dsh-hud-field{display:flex;flex-direction:column;gap:6px;padding:12px 0}",
      ".dsh-hud-field+.dsh-hud-field{border-top:.5px solid var(--dsw-alias-border-l2)}",
      ".dsh-hud-field-head{display:flex;align-items:center;gap:8px}",
      ".dsh-hud-field-label{flex:1;min-width:0;color:var(--dsw-alias-label-primary);font-size:13px;font-weight:500;line-height:1.5}",
      ".dsh-hud-field-hint{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:1.5}",
      ".dsh-hud-input{box-sizing:border-box;width:100%;border:.5px solid var(--dsw-alias-border-l4);background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);border-radius:8px;padding:8px 12px;font:inherit;font-size:13px;line-height:1.5}",
      ".dsh-hud-input:focus-visible{border-color:var(--dsw-alias-brand-primary);outline:none}",
      "textarea.dsh-hud-input{resize:vertical}",
      ".dsh-hud-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px}",
      ".dsh-hud-btn{appearance:none;border:.5px solid var(--dsw-alias-border-l4);background:transparent;color:var(--dsw-alias-label-primary);border-radius:8px;height:32px;padding:0 14px;font:inherit;font-size:13px;cursor:pointer;flex:none}",
      ".dsh-hud-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,0.06))}",
      ".dsh-hud-btn-saved{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary)}",
      ".dsh-hud-saved-note{color:var(--dsw-alias-state-success-primary);font-size:12px}",
      ".dsh-hud-toggle-btn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;flex:none;border:none;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,#666);cursor:pointer;padding:0;position:relative;}",
      ".dsh-hud-toggle-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,0.06));}",
      ".dsh-hud-toggle-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px;}",
      ".dsh-hud-toggle-btn.is-open{background:var(--dsw-alias-state-warn-tertiary,rgba(255,180,0,0.15));color:var(--dsw-alias-state-warn-label,#b8860b);}",
      ".dsh-hud-link{appearance:none;border:0;background:transparent;padding:1px 3px;margin:0 -3px;border-radius:4px;font-family:inherit;font-size:11px;line-height:18px;cursor:pointer;white-space:nowrap;color:inherit;font-variant-numeric:tabular-nums;}",
      ".dsh-hud-link:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,0.06));text-decoration:underline;}",
      ".dsh-hud-link:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px;}",
      ".dsh-hud-file{appearance:none;display:flex;align-items:baseline;gap:6px;width:100%;box-sizing:border-box;border:0;background:transparent;padding:2px 4px 2px 14px;margin:0;border-radius:5px;font-family:inherit;font-size:12px;line-height:20px;text-align:left;color:var(--dsw-alias-label-primary);white-space:nowrap;font-variant-numeric:tabular-nums;}",
      "button.dsh-hud-file{cursor:pointer;}",
      "button.dsh-hud-file:hover{background:var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,0.06));}",
      "button.dsh-hud-file:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px;}",
      ".dsh-hud-block{margin-top:8px;padding:8px 9px;border-radius:var(--dsw-radius-md,10px);border:0.5px solid var(--dsw-alias-border-l2);background:transparent;}",
      ".dsh-hud-scroll{scrollbar-width:thin;scrollbar-color:transparent transparent;}",
      ".dsh-hud-scroll.is-scrolling{scrollbar-color:var(--dsw-alias-scrollbar-bg-l2,rgba(128,128,128,0.45)) transparent;}",
      ".dsh-hud-scroll::-webkit-scrollbar{width:6px;height:6px;}",
      ".dsh-hud-scroll::-webkit-scrollbar-track{background:transparent;}",
      ".dsh-hud-scroll::-webkit-scrollbar-thumb{background:transparent;border-radius:999px;}",
      ".dsh-hud-scroll.is-scrolling::-webkit-scrollbar-thumb{background:var(--dsw-alias-scrollbar-bg-l2,rgba(128,128,128,0.45));}",
      ".dsh-hud-scroll::-webkit-scrollbar-button{display:none;}",
    ].join("\n");
    let cardCssInjected = false;
    function injectCardCss() {
      if (typeof document === "undefined") return;
      let tag = null;
      try { tag = document.getElementById("dsh-hud-settings-card-style"); } catch (error) { tag = null; }
      if (tag === null || tag === undefined) {
        if (cardCssInjected) return;
        cardCssInjected = true;
        tag = document.createElement("style");
        tag.id = "dsh-hud-settings-card-style";
        document.head.appendChild(tag);
      }
      // HMR 只换 client 代码、不重载页面时，旧的 style 元素会一直留着；必须同步成新 CSS，
      // 否则新加的 .dsh-hud-link / .dsh-hud-file 等 class 没样式（按钮变成默认灰框）。
      if (tag.textContent !== CARD_CSS) tag.textContent = CARD_CSS;
    }

    // 设置页的 HUD 配置组件（2026-08-18）：关注仓库配置
    // 保存反馈统一口径（2026-08-21）：按钮短暂变绿"✓ 已保存" + 按钮旁绿字
    function HudSettingsCard(props) {
      const [value, setValue] = react.useState(readExtraRepos);
      const [saved, setSaved] = react.useState(false);
      const [displayMode, setDisplayMode] = react.useState(readDisplayMode);
      const [modeSaved, setModeSaved] = react.useState(false);
      const savedTimer = react.useRef(null);
      // ── 可调配置（2026-09-26 加）：提交条数 / 余额三档 / 余额预设与自定义字段 ──
      // 值存在 profile 条目 config 里（volatile → 保存即时生效）；这里只做读、改、存。
      const [cfg, setCfg] = react.useState(null);
      const [cfgSaved, setCfgSaved] = react.useState(false);
      const [cfgError, setCfgError] = react.useState("");
      react.useEffect(() => {
        let alive = true;
        fetch("/api/dsh-hud/config", { credentials: "same-origin" })
          .then((r) => r.json())
          .then((d) => { if (alive && d && d.ok) setCfg(d.config || {}); })
          .catch(() => { /* 读不到就留默认，保存仍可用 */ });
        return () => { alive = false; };
      }, []);
      const cfgField = (key, v) => setCfg(Object.assign({}, cfg || {}, { [key]: v }));
      const saveCfg = async () => {
        setCfgError("");
        try {
          const r = await fetch("/api/dsh-hud/config", {
            method: "POST",
            credentials: "same-origin",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(cfg || {}),
          });
          const d = await r.json().catch(() => null);
          if (!r.ok || !d || !d.ok) { setCfgError((d && d.error) || ("HTTP " + r.status)); return; }
          setCfgSaved(true);
          if (savedTimer.current !== null) clearTimeout(savedTimer.current);
          savedTimer.current = setTimeout(() => { setCfgSaved(false); savedTimer.current = null; }, 2000);
        } catch (e) { setCfgError(String(e && e.message ? e.message : e)); }
      };
      const save = () => {
        writeExtraRepos(value);
        // 通知主面板刷新（共享 storage 事件；面板在其它标签页时也生效）
        try { window.dispatchEvent(new Event("dsh-hud-repos-changed")); } catch (error) { /* ignore */ }
        setSaved(true);
        if (savedTimer.current !== null) clearTimeout(savedTimer.current);
        savedTimer.current = setTimeout(() => { setSaved(false); savedTimer.current = null; }, 2000);
      };
      const field = (label, hint, control, actions) => react.createElement("div", { className: "dsh-hud-field" },
        react.createElement("div", { className: "dsh-hud-field-head" },
          react.createElement("span", { className: "dsh-hud-field-label" }, label)
        ),
        hint ? react.createElement("div", { className: "dsh-hud-field-hint" }, hint) : null,
        control,
        actions ? react.createElement("div", { className: "dsh-hud-actions" }, actions) : null
      );

      return react.createElement("div", null,
        // 分区页（非卡片壳）时补一个标题；卡片壳自带标题，不重复
        props && props.inCard ? null : reactElement("h3", null, "HUD"),

        field(
          "显示方式",
          "窗口（默认）：吸附在官方会话面板下方，和它排成一列但各自独立；右侧栏标签页（旧）：旧的官方右栏标签页。保存后刷新页面生效",
          react.createElement("select", {
            className: "dsh-hud-input",
            value: displayMode,
            onChange: (e) => setDisplayMode(e.target.value),
          },
            react.createElement("option", { value: "window" }, "窗口（官方会话面板下方，默认）"),
            react.createElement("option", { value: "sidebar" }, "右侧栏标签页（旧）")
          ),
          [ react.createElement("button", {
              key: "save-display-mode", type: "button",
              className: "dsh-hud-btn" + (modeSaved ? " dsh-hud-btn-saved" : ""),
              onClick: () => { writeDisplayMode(displayMode); setModeSaved(true); },
            }, modeSaved ? "✓ 已保存" : "保存显示方式"),
            modeSaved ? reactElement("span", { className: "dsh-hud-saved-note" }, "刷新页面后生效") : null ]
        ),

        field(
          "关注仓库",
          "每行一个绝对路径；跨目录的 git 仓库会一起显示在 HUD 面板",
          react.createElement("textarea", {
            className: "dsh-hud-input",
            value: value,
            rows: 3,
            placeholder: "每行一个，如：\n/Users/me/projects/other\n/Users/me/projects/another",
            onChange: (e) => setValue(e.target.value),
          }),
          [ react.createElement("button", {
              key: "save-repos", type: "button",
              className: "dsh-hud-btn" + (saved ? " dsh-hud-btn-saved" : ""),
              onClick: save,
            }, saved ? "✓ 已保存" : "保存"),
            saved ? reactElement("span", { className: "dsh-hud-saved-note" }, "面板已刷新") : null ]
        ),

        field(
          "提交记录条数",
          "关注仓库折叠里的最近提交条数（1~50，默认 10）",
          reactElement("input", {
            className: "dsh-hud-input",
            type: "number", min: 1, max: 50,
            value: cfg ? String(cfg.commitCount === undefined || cfg.commitCount === null ? 10 : cfg.commitCount) : "10",
            onChange: (e) => cfgField("commitCount", Number(e.target.value)),
          })
        ),

        field(
          "余额显示",
          "关＝不请求也不显示；官方＝DeepSeek 官方接口（只认官方 key）；自定义＝你自己的接口（下面填）",
          reactElement("select", {
            className: "dsh-hud-input",
            value: (cfg && cfg.balanceMode) || "official",
            onChange: (e) => cfgField("balanceMode", e.target.value),
          },
            reactElement("option", { value: "off" }, "关（不显示余额）"),
            reactElement("option", { value: "official" }, "官方（DeepSeek）"),
            reactElement("option", { value: "custom" }, "自定义接口")
          )
        ),

        field(
          "余额预设",
          "选一个服务就自动带好地址 / 请求头 / 字段路径 / 凭据变量；下面自己填的字段优先于预设。one-api 系的地址每家不同，仍需自己填",
          reactElement("select", {
            className: "dsh-hud-input",
            value: (cfg && cfg.balancePreset) || "",
            onChange: (e) => cfgField("balancePreset", e.target.value),
          },
            reactElement("option", { value: "" }, "（不用预设）"),
            reactElement("option", { value: "kimi" }, "Kimi / Moonshot"),
            reactElement("option", { value: "siliconflow" }, "SiliconFlow"),
            reactElement("option", { value: "openrouter" }, "OpenRouter（两字段相减）"),
            reactElement("option", { value: "zai" }, "z.ai"),
            reactElement("option", { value: "one-api" }, "one-api / 中转站（要填地址）"),
            reactElement("option", { value: "deepseek" }, "DeepSeek 官方")
          )
        ),

        ((cfg && cfg.balanceMode) === "custom" || (cfg && cfg.balancePreset && cfg.balancePreset !== "deepseek"))
          ? reactElement("div", null,
              field("接口地址", "完整 URL（必须 https，本机地址除外）；此地址会收到你的 API key",
                reactElement("input", { className: "dsh-hud-input", placeholder: "https://my-gateway.example.com/api/user/self",
                  value: (cfg && cfg.balanceUrl) || "", onChange: (e) => cfgField("balanceUrl", e.target.value) })),
              field("凭据环境变量名", "留空＝DEEPSEEK_API_KEY；one-api 系要填**系统访问令牌**所在的环境变量名",
                reactElement("input", { className: "dsh-hud-input", placeholder: "MY_GATEWAY_KEY",
                  value: (cfg && cfg.balanceTokenEnv) || "", onChange: (e) => cfgField("balanceTokenEnv", e.target.value) })),
              field("请求头名", "默认 authorization（值形如 Bearer <key>）；填 x-api-key 之类则原样放",
                reactElement("input", { className: "dsh-hud-input", placeholder: "authorization",
                  value: (cfg && cfg.balanceHeader) || "", onChange: (e) => cfgField("balanceHeader", e.target.value) })),
              field("余额字段路径", "如 data.balance、balance_infos[0].total_balance；留空则宽松找常见字段",
                reactElement("input", { className: "dsh-hud-input", placeholder: "data.balance",
                  value: (cfg && cfg.balancePath) || "", onChange: (e) => cfgField("balancePath", e.target.value) })),
              field("单位换算", "one-api 系 data.quota 是原始额度单位，如每元 500000 → 填 500000；不换算保持 1",
                reactElement("input", { className: "dsh-hud-input", type: "number", min: 0,
                  value: cfg && cfg.balanceScale !== undefined && cfg.balanceScale !== null ? String(cfg.balanceScale) : "1",
                  onChange: (e) => cfgField("balanceScale", Number(e.target.value)) })),
              field("需减去的字段", "OpenRouter 之类要「总额 − 已用」时填已用字段路径，如 data.total_usage",
                reactElement("input", { className: "dsh-hud-input", placeholder: "（不用就留空）",
                  value: (cfg && cfg.balanceSubtractPath) || "", onChange: (e) => cfgField("balanceSubtractPath", e.target.value) })),
              field("额外请求头", "需要第二个头时写 “Name: value”，如 Dmx-Api-User: 12345",
                reactElement("input", { className: "dsh-hud-input", placeholder: "（不用就留空）",
                  value: (cfg && cfg.balanceExtraHeader) || "", onChange: (e) => cfgField("balanceExtraHeader", e.target.value) }))
            )
          : null,

        field(
          "保存上面的设置",
          "写进当前 profile 的插件配置（volatile 字段即时生效，不用重启）",
          null,
          [ reactElement("button", {
              key: "save-cfg", type: "button",
              className: "dsh-hud-btn" + (cfgSaved ? " dsh-hud-btn-saved" : ""),
              onClick: saveCfg,
            }, cfgSaved ? "✓ 已保存" : "保存配置"),
            cfgSaved ? reactElement("span", { className: "dsh-hud-saved-note" }, "已即时生效") : null,
            cfgError ? reactElement("span", { className: "dsh-hud-saved-note" }, "保存失败：" + cfgError) : null ]
        )
      );
    }

    /** createElement 简写（设置卡片内部用，减少嵌套噪音） */
    const reactElement = (type, props, ...children) => react.createElement(type, props, ...children);

    function apply(ctx) {
      injectCardCss();
      const slots = ctx.get("slots");
      if (slots === undefined) return;

      const summaryInFlight = new Map();
      function fetchSummary(sessionId) {
        const pending = summaryInFlight.get(sessionId);
        if (pending !== undefined) return pending;
        const repos = readExtraRepos();
        const query = "session=" + encodeURIComponent(sessionId) + (repos !== "" ? "&repos=" + encodeURIComponent(repos) : "");
        const request = (async function () {
          for (let attempt = 0; ; attempt++) {
            const res = await fetch("/api/dsh-hud?" + query, { cache: "no-store" });
            if (res.status === 429 && attempt < 3) {
              await new Promise(function (resolve) { setTimeout(resolve, 260 * (attempt + 1)); });
              continue;
            }
            if (!res.ok) throw new Error("HTTP " + res.status);
            return res.json();
          }
        })();
        summaryInFlight.set(sessionId, request);
        const clear = function () { if (summaryInFlight.get(sessionId) === request) summaryInFlight.delete(sessionId); };
        request.then(clear, clear);
        return request;
      }

      function relTime(epochSec) {
        const s = Math.floor(Date.now() / 1000) - epochSec;
        if (s < 60) return s + "秒前";
        if (s < 3600) return Math.floor(s / 60) + "分钟前";
        if (s < 86400) return Math.floor(s / 3600) + "小时前";
        return Math.floor(s / 86400) + "天前";
      }

      function fmtTokens(n) {
        if (typeof n !== "number" || Number.isNaN(n)) return "--";
        if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
        if (n >= 1000) return (n / 1000).toFixed(1) + "k";
        return String(n);
      }
      function fmtPct(v) {
        if (typeof v !== "number" || Number.isNaN(v)) return "--";
        if (v >= 100) return "100%";
        return Number(v.toFixed(1)) + "%";
      }
      function fmtDuration(ms) {
        if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return "--";
        if (ms < 1000) return Math.round(ms) + "ms";
        const sec = ms / 1000;
        if (sec < 10) return sec.toFixed(1) + "s";
        if (sec < 60) return Math.round(sec) + "s";
        return Math.floor(sec / 60) + "m " + Math.round(sec % 60) + "s";
      }
      function modelDisplayName(id) {
        const s = String(id || "");
        if (s === "deepseek-flash") return "DeepSeek-V4.1-Flash";
        if (s === "deepseek-v4-pro") return "DeepSeek-V4-Pro";
        return s === "" ? "未知" : s;
      }
      function unquoteGitPath(p) {
        if (typeof p !== "string" || p.length < 2 || p[0] !== '"' || p[p.length - 1] !== '"') return p;
        const body = p.slice(1, -1);
        const enc = typeof TextEncoder === "function" ? new TextEncoder() : null;
        const bytes = [];
        function pushText(text) {
          if (enc !== null) { const b = enc.encode(text); for (let k = 0; k < b.length; k++) bytes.push(b[k]); }
          else { for (let k = 0; k < text.length; k++) bytes.push(text.charCodeAt(k) & 255); }
        }
        for (let i = 0; i < body.length; i++) {
          const ch = body[i];
          if (ch === "\\" && i + 1 < body.length) {
            const next = body[i + 1];
            if (/[0-7]/.test(next)) {
              let oct = next;
              let j = i + 2;
              while (j < body.length && oct.length < 3 && /[0-7]/.test(body[j])) { oct += body[j]; j++; }
              bytes.push(parseInt(oct, 8));
              i = j - 1;
            } else {
              i++;
              if (next === "n") bytes.push(10);
              else if (next === "t") bytes.push(9);
              else if (next === "r") bytes.push(13);
              else if (next === '"') bytes.push(34);
              else if (next === "\\") bytes.push(92);
              else if (next === "b") bytes.push(8);
              else if (next === "f") bytes.push(12);
              else if (next === "v") bytes.push(11);
              else if (next === "a") bytes.push(7);
              else pushText(next);
            }
          } else {
            // 一个 UTF-16 码元可能是代理对的一半；用码点切片更好
            const code = body.codePointAt(i);
            const text = String.fromCodePoint(code);
            if (code > 0xffff) i++;
            pushText(text);
          }
        }
        try { return new TextDecoder("utf-8").decode(new Uint8Array(bytes)); } catch (e) { return p; }
      }
      const STATUS_TEXT = { "??": "新", "A": "增", "M": "改", "D": "删", "R": "重", "C": "拷", "U": "冲", "T": "型", "!": "忽" };
      const STATUS_FULL = {
        "??": "未跟踪（新文件，还没加入 git）", "A": "新增到暂存区", "M": "内容有修改",
        "D": "已删除", "R": "重命名", "C": "复制", "U": "冲突未解决", "T": "类型变更", "!": "已忽略",
      };
      function statusColorOf(status) {
        if (status === "??") return "var(--dsw-alias-label-tertiary)";
        if (status === "A") return "var(--dsw-alias-state-success-primary)";
        if (status === "D" || status === "U") return "var(--dsw-alias-state-error-primary)";
        if (status === "R") return "var(--dsw-alias-state-business-primary)";
        return "var(--dsw-alias-state-warn-primary)";
      }
      function briefTokenUsage(p) {
        if (!p || typeof p !== "object") return null;
        const uncached = typeof p.uncachedInputTokens === "number" ? p.uncachedInputTokens : 0;
        const cacheRead = typeof p.cacheReadTokens === "number" ? p.cacheReadTokens : 0;
        const cacheWrite = typeof p.cacheWriteTokens === "number" ? p.cacheWriteTokens : 0;
        const output = typeof p.outputTokens === "number" ? p.outputTokens : 0;
        const input = uncached + cacheRead + cacheWrite;
        if (input === 0 && output === 0) return null;
        return { uncached, cacheRead, cacheWrite, input, output, total: input + output, cacheHit: input > 0 ? Math.round(cacheRead / input * 1000) / 10 : null };
      }
      function briefStats(p) {
        if (!p || typeof p !== "object") return null;
        const g = function (k) { return typeof p[k] === "number" ? p[k] : 0; };
        const out = { turns: g("turns"), steps: g("steps"), llmMs: g("llmMs"), toolMs: g("toolMs"), decodeMs: g("decodeMs"), decodeTokens: g("decodeTokens"), ttftMs: g("ttftMs"), ttftSteps: g("ttftSteps") };
        if (out.turns === 0 && out.steps === 0 && out.decodeTokens === 0 && out.llmMs === 0) return null;
        return out;
      }
      function briefPressure(p) {
        if (!p || typeof p !== "object") return null;
        const used = typeof p.projectedTokens === "number" ? p.projectedTokens : (typeof p.pressureTokens === "number" ? p.pressureTokens : null);
        const window = typeof p.contextWindow === "number" && p.contextWindow > 0 ? p.contextWindow : null;
        if (used === null || window === null) return null;
        return { used, window, percent: Math.min(100, Math.round(used / window * 100)) };
      }
      function briefBreakdown(p) {
        if (!p || typeof p !== "object") return null;
        const sys = p.systemTokens, tools = p.toolsTokens, msg = p.messageTokens;
        if (typeof sys !== "number" && typeof tools !== "number" && typeof msg !== "number") return null;
        return { system: typeof sys === "number" ? sys : 0, tools: typeof tools === "number" ? tools : 0, message: typeof msg === "number" ? msg : 0 };
      }

      let forgeScopeRequest = 0;
      function visibleForgeScopeButton() {
        if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return null;
        const buttons = document.querySelectorAll("[data-forge-scope]");
        for (let i = 0; i < buttons.length; i++) {
          const b = buttons[i];
          if (typeof b.getBoundingClientRect !== "function") continue;
          const r = b.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return b;
        }
        return null;
      }
      // 官方 forgeChanges.open 只接受 path/lens，不能指定 scope；打开后在 DOM 里点一下官方 scope 菜单。
      // 分支 / 未提交 都走这里切换，避免已有 Local changes 标签停在旧 scope。
      function chooseForgeScope(kind) {
        if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return;
        const SCOPE_LABELS = {
          branch: ["分支", "Branch"],
          uncommitted: ["未提交", "Uncommitted"],
          unstaged: ["未暂存", "Unstaged"],
          staged: ["已暂存", "Staged"],
        };
        const targetScope = Object.prototype.hasOwnProperty.call(SCOPE_LABELS, kind) ? kind : "branch";
        const wantedLabels = SCOPE_LABELS[targetScope];
        const token = ++forgeScopeRequest;
        let menuTries = 0;
        function pickFromMenu() {
          if (token !== forgeScopeRequest) return;
          const items = document.querySelectorAll('[role="menuitem"]');
          for (let i = 0; i < items.length; i++) {
            const el = items[i];
            const text = typeof el.textContent === "string" ? el.textContent.trim() : "";
            if (wantedLabels.indexOf(text) === -1) continue;
            if (typeof el.getBoundingClientRect === "function") {
              const r = el.getBoundingClientRect();
              if (r.width <= 0 || r.height <= 0) continue;
            }
            el.click();
            return;
          }
          if (++menuTries < 30) setTimeout(pickFromMenu, 60);
        }
        let tries = 0;
        function tryOpen() {
          if (token !== forgeScopeRequest) return;
          const button = visibleForgeScopeButton();
          if (button === null) {
            if (++tries < 40) setTimeout(tryOpen, 75);
            return;
          }
          if (button.getAttribute("data-forge-scope") === targetScope) return;
          if (button.getAttribute("aria-expanded") === "true") { pickFromMenu(); return; }
          button.click();
          setTimeout(pickFromMenu, 60);
        }
        setTimeout(tryOpen, 60);
      }

      // ── HUD 视图：窗口模式吸附在官方会话面板正下方；sidebar 模式是旧右侧栏标签页内容 ──
      function HudView(props) {
        const isWindow = !props || props.variant !== "sidebar";
        const info = react.useSyncExternalStore(subscribeSession, getSessionInfo);
        const sessionId = typeof info.sessionId === "string" ? info.sessionId : "";
        const modelUsage = info.modelUsage;
        const tokenUsage = info.tokenUsage;
        const sessionStats = info.sessionStats;
        const pressure = info.contextPressure;
        const breakdown = info.contextBreakdown;
        const planActive = info.planActive === true;
        const [anchor, setAnchor] = react.useState(null);
        const [state, setState] = react.useState({ loading: true, data: null, error: null, sessionId: "" });
        const [refreshTick, setRefreshTick] = react.useState(0);
        const [statsOpen, setStatsOpen] = react.useState(false);
        const [mcpOpen, setMcpOpen] = react.useState(false);
        const [moreOpen, setMoreOpen] = react.useState(false);
        const [commitsOpen, setCommitsOpen] = react.useState(false);
        const [changesOpen, setChangesOpen] = react.useState(false);
        const [groupCollapsed, setGroupCollapsed] = react.useState({});
        const [scrolling, setScrolling] = react.useState(false);
        const scrollHideTimer = react.useRef(null);
        const changeSigRef = react.useRef({ sessionId: "", sig: "" });
        const groupSigRef = react.useRef({ sessionId: "", sigs: {} });
        const commitKeyRef = react.useRef({ sessionId: "", key: "" });

        // 找官方会话面板的 DOM（[data-session-panel] 只在面板可见时存在）：读它下方空间放置 HUD 窗口。
        react.useEffect(function () {
          if (!isWindow || typeof document === "undefined") return undefined;
          let observed = null;
          let observedComposer = null;
          let ro = null;
          let raf = 0;
          function schedule(fn) {
            if (typeof requestAnimationFrame === "function") return requestAnimationFrame(fn);
            return setTimeout(fn, 16);
          }
          function cancel(id) {
            if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(id);
            else clearTimeout(id);
          }
          function measure() {
            const panel = document.querySelector("[data-session-panel]");
            if (!panel) {
              if (observed && ro) ro.unobserve(observed);
              observed = null;
              setAnchor(function (prev) { return prev === null ? prev : null; });
              return;
            }
            if (typeof ResizeObserver === "function") {
              if (ro === null) ro = new ResizeObserver(queue);
              if (panel !== observed) {
                if (observed) ro.unobserve(observed);
                observed = panel;
                ro.observe(panel);
              }
            }
            if (typeof panel.getBoundingClientRect !== "function") return;
            const rect = panel.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) { setAnchor(function (prev) { return prev === null ? prev : null; }); return; }
            const composer = document.querySelector("[data-composer-seat]");
            if (composer !== observedComposer && ro !== null) {
              if (observedComposer) ro.unobserve(observedComposer);
              observedComposer = composer;
              if (composer) ro.observe(composer);
            }
            const cr = composer && typeof composer.getBoundingClientRect === "function" ? composer.getBoundingClientRect() : null;
            const winH = typeof window.innerHeight === "number" ? window.innerHeight : 768;
            const bottomLimit = cr && cr.top > 0 ? cr.top - 12 : winH - 12;
            const top = Math.round(rect.bottom + 8);
            const maxHeight = Math.max(140, Math.round(bottomLimit - top));
            const left = Math.round(rect.left);
            const width = Math.round(rect.width);
            setAnchor(function (prev) {
              if (prev && prev.left === left && prev.top === top && prev.width === width && prev.maxHeight === maxHeight) return prev;
              return { left: left, top: top, width: width, maxHeight: maxHeight };
            });
          }
          function queue() {
            if (raf) return;
            raf = schedule(function () { raf = 0; measure(); });
          }
          // 不要 observe(document.body): 会话流式输出时每次 DOM 变动都会触发 measure
          // → 强制 layout，长对话会被拖到 CPU 100%（2026-12-15 实测）。
          // 现在用 panel/composer 的 ResizeObserver + 低频(800ms)兜底查 DOM 替换。
          const anchorTimer = setInterval(queue, 800);
          window.addEventListener("resize", queue);
          measure();
          return function () {
            clearInterval(anchorTimer);
            if (ro) ro.disconnect();
            window.removeEventListener("resize", queue);
            if (raf) cancel(raf);
          };
        }, []);

        const visible = isWindow ? (anchor !== null && info.hudOpen !== false) : true;

        react.useEffect(function () {
          if (!visible || sessionId === "") return undefined;
          let cancelled = false;
          let inflight = false;
          setState(function (prev) {
            return { loading: true, data: prev.sessionId === sessionId ? prev.data : null, error: null, sessionId: sessionId };
          });
          function load() {
            if (inflight) return;
            inflight = true;
            fetchSummary(sessionId).then(function (data) {
              inflight = false;
              if (cancelled) return;
              setState({ loading: false, data: data, error: null, sessionId: sessionId });
            }).catch(function (err) {
              inflight = false;
              if (cancelled) return;
              setState(function (prev) {
                return {
                  loading: false,
                  data: prev.sessionId === sessionId ? prev.data : null,
                  error: err instanceof Error ? err.message : String(err),
                  sessionId: sessionId,
                };
              });
            });
          }
          load();
          const timer = setInterval(function () {
            if (document.visibilityState !== "visible") return;
            load();
          }, 30000);
          const onVisible = function () {
            if (document.visibilityState === "visible") load();
          };
          window.addEventListener("focus", onVisible);
          document.addEventListener("visibilitychange", onVisible);
          return function () {
            cancelled = true;
            clearInterval(timer);
            window.removeEventListener("focus", onVisible);
            document.removeEventListener("visibilitychange", onVisible);
          };
        }, [sessionId, refreshTick, visible]);

        // 卡片/文件组默认收起；有变化（首次载入有脏文件也算）就自动展开。
        // 用户手动收起后，只有该组的内容指纹变了才重新展开。
        react.useEffect(function () {
          const sd = state.sessionId === sessionId ? state.data : null;
          if (!sd || !sd.git) return;
          const repos = Array.isArray(sd.git.repos) ? sd.git.repos : [];
          const fileSig = function (f) {
            return [f && f.path, f && f.status, f && (Number(f.add) || 0), f && (Number(f.del) || 0), f && f.untracked ? 1 : 0].join(":");
          };
          const repoKeyOf = function (r) {
            return r ? (r.path || ((r.parent ? r.parent + ">" : "") + (r.name || ""))) : "";
          };
          const changesSig = repos.filter(function (r) { return r && Array.isArray(r.files) && r.files.length > 0; })
            .map(function (r) { return repoKeyOf(r) + "=" + r.files.map(fileSig).join(","); }).join("|");
          const prevChange = changeSigRef.current.sessionId === sessionId ? changeSigRef.current.sig : "";
          if (changesSig !== prevChange) {
            if (changesSig !== "") setChangesOpen(true);
            else setChangesOpen(false);
          }
          changeSigRef.current = { sessionId: sessionId, sig: changesSig };
          let latestHash = "";
          let latestTime = -1;
          for (const r of repos) {
            if (!r || !Array.isArray(r.commits)) continue;
            for (const c of r.commits) {
              const t = c && typeof c.time === "number" ? c.time : 0;
              if (t > latestTime) { latestTime = t; latestHash = c && typeof c.hash === "string" ? c.hash : ""; }
            }
          }
          const latestKey = latestHash === "" ? "" : latestHash + ":" + latestTime;
          const prevCommitKey = commitKeyRef.current.sessionId === sessionId ? commitKeyRef.current.key : "";
          if (prevCommitKey !== "" && latestKey !== "" && latestKey !== prevCommitKey) setCommitsOpen(true);
          commitKeyRef.current = { sessionId: sessionId, key: latestKey };
          const nextGroups = {};
          for (const r of repos) {
            if (!r || !Array.isArray(r.files)) continue;
            const rk = repoKeyOf(r);
            nextGroups[rk + "|uncommitted"] = r.files.map(fileSig).join(",");
          }
          const prevGroups = groupSigRef.current.sessionId === sessionId ? groupSigRef.current.sigs : {};
          const reopened = [];
          for (const k in nextGroups) {
            if (prevGroups[k] !== undefined && prevGroups[k] !== nextGroups[k]) reopened.push(k);
          }
          groupSigRef.current = { sessionId: sessionId, sigs: nextGroups };
          if (reopened.length > 0) {
            setGroupCollapsed(function (old) { const out = Object.assign({}, old); for (let i = 0; i < reopened.length; i++) delete out[reopened[i]]; return out; });
          }
        }, [state.data, state.sessionId, sessionId]);

        react.useEffect(function () {
          return function () { if (scrollHideTimer.current !== null) { clearTimeout(scrollHideTimer.current); scrollHideTimer.current = null; } };
        }, []);

        if (!visible) return null;

        const data = state.sessionId === sessionId ? state.data : null;
        const error = state.sessionId === sessionId ? state.error : null;
        const loading = state.sessionId !== sessionId || state.loading;
        const closeOverlay = function () {};
        const refresh = function () {
          setRefreshTick(function (n) { return n + 1; });
          closeOverlay();
        };
        const forgeChanges = (function () { try { return ctx.get("forgeChanges"); } catch (e) { return undefined; } })();
        const version = data && typeof data.version === "string" ? data.version : null;
        const stamp = new Date().toLocaleTimeString();

        const muted = "var(--dsw-alias-label-tertiary, #999)";
        const secondary = "var(--dsw-alias-label-secondary, #666)";
        const success = "var(--dsw-alias-state-success-primary)";
        const warn = "var(--dsw-alias-state-warn-primary, #e8a13a)";
        const errorColor = "var(--dsw-alias-state-error-primary)";
        const rowBase = { display: "flex", alignItems: "center", gap: "7px", fontSize: 12, lineHeight: "22px" };
        // 所有模块统一用 .dsh-hud-block 卡片（和「本会话」同一套），样式集中在上面 CARD_CSS。

        const models = modelUsage && Array.isArray(modelUsage.models) ? modelUsage.models : [];
        const currentModel = modelUsage && typeof modelUsage.currentModel === "string" ? modelUsage.currentModel : null;
        const speed = sessionStats && sessionStats.decodeMs > 0 && sessionStats.decodeTokens > 0
          ? Math.round(sessionStats.decodeTokens / (sessionStats.decodeMs / 1000)) : null;
        const avgTtft = sessionStats && sessionStats.ttftSteps > 0 && sessionStats.ttftMs > 0
          ? sessionStats.ttftMs / sessionStats.ttftSteps : null;
        const hasStats = !!(sessionStats || tokenUsage || pressure || planActive || currentModel);
        const statsLine1 = sessionStats
          ? sessionStats.turns + " 轮 " + sessionStats.steps + " 步" + (speed !== null ? " · " + speed + " tok/s" : "")
          : "暂无会话统计";
        const statsBits = [];
        if (tokenUsage) statsBits.push(fmtTokens(tokenUsage.total) + " tok");
        if (tokenUsage && tokenUsage.cacheHit !== null) statsBits.push("缓存 " + fmtPct(tokenUsage.cacheHit));
        if (pressure) statsBits.push("上下文 " + pressure.percent + "%");
        const statsLine2 = statsBits.length > 0 ? statsBits.join(" · ") : (hasStats ? "暂无用量" : "开始对话后显示");
        const statRow = function (label, value) {
          return react.createElement("div", { key: "stat-" + label, style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, fontSize: 11, lineHeight: "19px" } },
            react.createElement("span", { style: { color: muted, flexShrink: 0 } }, label),
            react.createElement("span", { style: { color: secondary, textAlign: "right", minWidth: 0, overflowWrap: "anywhere" } }, value)
          );
        };
        const statRows = [];
        if (sessionStats) {
          statRows.push(statRow("回合 / 步数", sessionStats.turns + " 轮 · " + sessionStats.steps + " 步"));
          if (speed !== null) statRows.push(statRow("解码速度", speed + " tok/s"));
          if (sessionStats.llmMs > 0) statRows.push(statRow("模型耗时", fmtDuration(sessionStats.llmMs)));
          if (sessionStats.toolMs > 0) statRows.push(statRow("工具耗时", fmtDuration(sessionStats.toolMs)));
          if (avgTtft !== null) statRows.push(statRow("平均首字", fmtDuration(avgTtft)));
        }
        if (tokenUsage) {
          statRows.push(statRow("Token 总量", fmtTokens(tokenUsage.total)));
          statRows.push(statRow("未缓存输入", fmtTokens(tokenUsage.uncached)));
          statRows.push(statRow("缓存读取", fmtTokens(tokenUsage.cacheRead)));
          if (tokenUsage.cacheWrite > 0) statRows.push(statRow("缓存写入", fmtTokens(tokenUsage.cacheWrite)));
          statRows.push(statRow("输出", fmtTokens(tokenUsage.output)));
          if (tokenUsage.cacheHit !== null) statRows.push(statRow("缓存命中", fmtPct(tokenUsage.cacheHit)));
        }
        if (pressure) statRows.push(statRow("上下文占用", pressure.percent + "% · ~" + fmtTokens(pressure.used) + " / " + fmtTokens(pressure.window)));
        if (breakdown) statRows.push(statRow("上下文构成", "系统 " + fmtTokens(breakdown.system) + " · 工具 " + fmtTokens(breakdown.tools) + " · 对话 " + fmtTokens(breakdown.message)));
        if (currentModel !== null) statRows.push(statRow("当前模型", modelDisplayName(currentModel)));
        if (planActive) statRows.push(statRow("计划模式", "开"));
        if (models.length > 1) {
          statRows.push(react.createElement("div", { key: "models-title", style: { fontSize: 11, fontWeight: 500, color: secondary, marginTop: 4 } }, "分模型"));
          for (let mi = 0; mi < models.length; mi++) {
            const m = models[mi];
            statRows.push(react.createElement("div", { key: "model-" + mi, style: { display: "flex", alignItems: "baseline", gap: 5, fontSize: 11, lineHeight: "19px", flexWrap: "wrap" } },
              react.createElement("span", { style: { color: "var(--dsw-alias-state-business-primary)" } }, modelDisplayName(typeof m.model === "string" ? m.model : "unknown")),
              react.createElement("span", { style: { color: muted } }, (typeof m.requests === "number" ? m.requests : 0) + " 次 · ↑" + fmtTokens((m.uncachedInput || 0) + (m.cacheRead || 0)) + " ↓" + fmtTokens(m.output || 0) + (typeof m.cacheHitPct === "number" ? " · 缓存 " + m.cacheHitPct + "%" : ""))
            ));
          }
        }
        const balance = data ? data.balance : undefined;
        const balanceText = balance != null && typeof balance.total === "number"
          ? (balance.currency === "CNY" ? "¥" : (balance.currency || "") + " ") + balance.total.toFixed(2)
          : "--";
        const balanceTitle = balance != null
          ? (balance.source === "custom"
              ? "余额（自定义接口）"
              : "官方余额 · 含赠金 ¥" + balance.granted + " · 充值 ¥" + balance.toppedUp)
          : "余额不可用（模式关闭 / 无凭据 / 接口失败——可在插件配置里设 balanceMode）";
        const statsBlock = react.createElement("div", {
          role: "button",
          tabIndex: 0,
          onClick: function () { setStatsOpen(!statsOpen); },
          title: statsOpen ? "收起本会话统计" : "展开本会话统计",
          className: "dsh-hud-block",
          style: { cursor: "pointer", userSelect: "none" },
        },
          react.createElement("div", { style: { display: "flex", alignItems: "center", gap: 5, fontSize: 12, lineHeight: "20px", fontWeight: 500, color: secondary } },
            icon(ICON_GAUGE, 12, secondary),
            react.createElement("span", null, "本会话"),
            currentModel !== null
              ? react.createElement("span", { title: "当前模型：" + String(currentModel), style: { display: "inline-flex", alignItems: "center", gap: 3, marginLeft: 2, color: "var(--dsw-alias-state-business-primary)", fontSize: 11, fontWeight: 400, minWidth: 0 } },
                  icon(ICON_MODEL, 11, "currentColor"),
                  react.createElement("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, modelDisplayName(currentModel))
                )
              : null,
            react.createElement("span", { "aria-hidden": "true", style: { marginLeft: "auto", color: muted, fontWeight: 400, fontSize: 11, flexShrink: 0 } }, statsOpen ? "▾" : "▸")
          ),
          react.createElement("div", { style: { display: "flex", alignItems: "center", gap: 5, fontSize: 12, lineHeight: "20px", marginTop: 3 } },
            icon(ICON_HISTORY, 11, muted),
            react.createElement("span", null, statsLine1)
          ),
          react.createElement("div", { style: { fontSize: 11, lineHeight: "18px", color: secondary, marginTop: 1, paddingLeft: 16 } }, statsLine2),
          data !== null
            ? react.createElement("div", { title: balanceTitle, style: { display: "flex", alignItems: "center", gap: 5, fontSize: 11, lineHeight: "18px", color: secondary, marginTop: 2, paddingLeft: 16 } },
                icon(ICON_WALLET, 11, secondary),
                react.createElement("span", null, "余额"),
                react.createElement("span", { style: { marginLeft: "auto", color: balance != null ? success : muted } }, balanceText)
              )
            : null,
          statsOpen
            ? react.createElement("div", { style: { marginTop: 6, paddingTop: 6, borderTop: "1px solid var(--dsw-alias-border-l1, rgba(0,0,0,0.06))", cursor: "default", userSelect: "text" } },
                statRows.length > 0 ? statRows : react.createElement("div", { style: { fontSize: 11, color: muted } }, "暂无会话统计")
              )
            : null
        );

        const repoList = data && data.git && Array.isArray(data.git.repos) && data.git.repos.length > 0
          ? data.git.repos
          : (data && data.git && Array.isArray(data.git.files)
            ? [{ name: "当前仓库", branch: data.git.branch, ahead: data.git.ahead, behind: data.git.behind, files: data.git.files, commits: data.git.commits, active: true }]
            : []);
        const dirtyRepos = repoList.filter(function (r) { return r && Array.isArray(r.files) && r.files.length > 0; });
        const dirtyFiles = dirtyRepos.reduce(function (n, r) { return n + r.files.length; }, 0);
        // 当前仓库第一；同级保持 git 收集顺序（父仓库在前、子仓库紧随）。
        const sortedDirty = dirtyRepos.slice().sort(function (a, b) {
          return (b.active === true ? 1 : 0) - (a.active === true ? 1 : 0);
        });
        const cleanCount = repoList.length - dirtyRepos.length;
        const latestCommits = (function () {
          const all = [];
          for (const repo of repoList) {
            if (!repo || !Array.isArray(repo.commits)) continue;
            const label = repo.parent ? repo.parent + " › " + repo.name : repo.name;
            for (const c of repo.commits) {
              if (!c || typeof c.hash !== "string") continue;
              all.push({ hash: c.hash, subject: c.subject || "", time: Number(c.time) || 0, repo: repo.name, repoLabel: label, active: repo.active === true });
            }
          }
          all.sort(function (a, b) { return b.time - a.time; });
          return all.slice(0, 10);
        })();

        const ensureSidebarExpanded = function () {
          const pane = getSidebarRight();
          if (!pane || typeof pane.isExpanded !== "function" || typeof pane.toggleExpanded !== "function") return;
          try { if (!pane.isExpanded()) pane.toggleExpanded(); } catch (e) { /* ignore */ }
        };
        const openLocalChanges = function (scope, path) {
          if (!forgeChanges || typeof forgeChanges.open !== "function" || typeof sessionId !== "string" || sessionId === "") return;
          try {
            const target = { sessionId: sessionId, source: { kind: "local" } };
            if (typeof path === "string" && path !== "") forgeChanges.open(target, { path: path });
            else forgeChanges.open(target);
            ensureSidebarExpanded();
            chooseForgeScope(scope || "branch");
            setTimeout(ensureSidebarExpanded, 120);
            closeOverlay();
          } catch (e) { /* leave the panel open when the sidebar cannot open it */ }
        };

        const openExtraRepo = function (repo) {
          const pane = getSidebarRight();
          if (!pane || typeof pane.openTab !== "function" || !repo || typeof repo.path !== "string" || repo.path === "" || sessionId === "") return false;
          try { pane.openTab("files", { params: { path: repo.path } }); return true; } catch (e) { return false; }
        };
        const openExtraFile = function (repo, relPath) {
          const pane = getSidebarRight();
          if (!pane || typeof pane.openResource !== "function" || !repo || typeof repo.path !== "string" || repo.path === "" || sessionId === "") return false;
          const abs = repo.path.replace(/\/+$/, "") + "/" + String(relPath || "").replace(/^\/+/, "");
          const encoded = abs.split("/").map(function (seg) { return encodeURIComponent(seg).replace(/%3A/gi, ":"); }).join("/");
          const address = "dsh-resource://file/session/" + encodeURIComponent(sessionId) + "/" + encoded;
          try { pane.openResource(address, { destination: "sidebar" }); ensureSidebarExpanded(); return true; } catch (e) { return false; }
        };

        const branchLine = function (repo) {
          const bits = [];
          if (repo.branch) bits.push(repo.branch);
          const ahead = Number(repo.ahead) || 0;
          const behind = Number(repo.behind) || 0;
          if (ahead > 0 || behind > 0) bits.push("↑" + ahead + " ↓" + behind);
          return bits.join(" ");
        };

        const fileSummary = function (file) {
          if (file.untracked === true || file.status === "??") return null;
          const add = Number(file.add) || 0;
          const del = Number(file.del) || 0;
          if (add + del <= 0) return null;
          return react.createElement("span", { style: { flexShrink: 0, fontSize: 11 } },
            react.createElement("span", { style: { color: success } }, "+" + add),
            " ",
            react.createElement("span", { style: { color: errorColor } }, "-" + del)
          );
        };
        const fileRow = function (file, mode, repo) {
          const status = typeof file.status === "string" ? file.status : "";
          const pathText = unquoteGitPath(file.path);
          const props = {
            className: "dsh-hud-file",
            title: (STATUS_FULL[status] || ("git 状态：" + (status || ""))) + (mode !== null ? "；点击在右侧栏查看" : ""),
          };
          if (mode === "local") {
            props.type = "button";
            props.onClick = function (ev) { ev.stopPropagation(); openLocalChanges("uncommitted", pathText); };
          } else if (mode === "extra") {
            props.type = "button";
            props.onClick = function (ev) { ev.stopPropagation(); openExtraFile(repo, pathText); };
          }
          return react.createElement(mode !== null ? "button" : "div", Object.assign({ key: file.path }, props),
            react.createElement("span", { style: { color: statusColorOf(status), width: 16, flexShrink: 0, fontSize: 11, fontWeight: 600 } }, STATUS_TEXT[status] || status || "?"),
            react.createElement("span", { title: pathText, style: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" } }, pathText),
            fileSummary(file)
          );
        };
        const fileGroups = function (repo, mode) {
          const list = Array.isArray(repo.files) ? repo.files : [];
          if (list.length === 0) return null;
          const repoKey = repo.path || ((repo.parent ? repo.parent + ">" : "") + repo.name);
          const groupKey = repoKey + "|uncommitted";
          const groupClosed = groupCollapsed[groupKey] === true;
          const heading = mode === "local"
            ? react.createElement("button", {
                type: "button", className: "dsh-hud-link", title: "在右侧栏查看未提交（含未跟踪文件）",
                onClick: function (ev) { ev.stopPropagation(); openLocalChanges("uncommitted"); },
                style: { color: muted, padding: 0 },
              }, "未提交 (" + list.length + ")")
            : mode === "extra"
              ? react.createElement("button", {
                  type: "button", className: "dsh-hud-link", title: "在右侧栏打开该仓库文件树",
                  onClick: function (ev) { ev.stopPropagation(); openExtraRepo(repo); },
                  style: { color: muted, padding: 0 },
                }, "未提交 (" + list.length + ")")
              : react.createElement("span", null, "未提交 (" + list.length + ")");
          return react.createElement("div", { style: { marginTop: 1, marginBottom: 3 } },
            react.createElement("div", { style: { display: "flex", alignItems: "center", gap: 2, fontSize: 11, lineHeight: "18px", color: muted, marginTop: 3, paddingLeft: 14 } },
              react.createElement("button", {
                type: "button",
                "aria-label": (groupClosed ? "展开" : "收起") + "未提交文件",
                title: groupClosed ? "展开未提交文件" : "收起未提交文件",
                onClick: function (ev) { ev.stopPropagation(); setGroupCollapsed(function (old) { const out = Object.assign({}, old); if (groupClosed) delete out[groupKey]; else out[groupKey] = true; return out; }); },
                style: { border: 0, background: "transparent", padding: 0, margin: 0, width: 12, color: muted, cursor: "pointer", fontSize: 11, lineHeight: "18px", fontFamily: "inherit", flexShrink: 0 },
              }, groupClosed ? "▸" : "▾"),
              heading
            ),
            groupClosed
              ? null
              : react.createElement("div", null,
                  list.map(function (file) { return fileRow(file, mode, repo); })
                )
          );
        };

        const dirtyRows = sortedDirty.map(function (repo, index) {
          const isActive = repo.active === true;
          const canLocalJump = isActive && forgeChanges && typeof forgeChanges.open === "function" && sessionId !== "";
          const canExtraJump = !isActive && typeof repo.path === "string" && repo.path !== "" && sessionId !== "" && getSidebarRight() !== undefined;
          const canJump = canLocalJump || canExtraJump;
          const fullName = repo.parent ? repo.parent + " › " + repo.name : repo.name;
          const bit = branchLine(repo);
          const files = Array.isArray(repo.files) ? repo.files : [];
          const scopeLink = function (label, scope, title, extraStyle) {
            return react.createElement("button", {
              type: "button", className: "dsh-hud-link", title: title,
              onClick: function (ev) { ev.stopPropagation(); if (canLocalJump) openLocalChanges(scope); else openExtraRepo(repo); },
              style: Object.assign({ color: muted }, extraStyle || {}),
            }, label);
          };
          const row = react.createElement("div", {
            onClick: canJump ? function () { if (canLocalJump) openLocalChanges("branch"); else openExtraRepo(repo); } : undefined,
            title: canLocalJump ? "打开官方“本地变更” · " + fullName : (canExtraJump ? "在右侧栏打开该仓库文件树 · " + fullName : "关注仓库 · " + fullName),
            style: Object.assign({}, rowBase, { padding: "2px 0", cursor: canJump ? "pointer" : "default" }),
          },
            react.createElement("span", { style: { width: 6, height: 6, borderRadius: 3, background: warn, flexShrink: 0 } }),
            react.createElement("span", { style: { fontWeight: isActive ? 600 : 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: isActive ? 124 : 174 } }, fullName),
            isActive
              ? react.createElement("span", { style: { fontSize: 11, lineHeight: "15px", color: secondary, background: "var(--dsw-alias-interactive-bg-hover, rgba(0,0,0,0.06))", borderRadius: 7, padding: "0 5px", flexShrink: 0 } }, "当前")
              : null,
            bit !== "" ? (canJump
              ? scopeLink(bit, "branch", canLocalJump ? "在右侧栏查看分支范围" : "在右侧栏打开该仓库文件树", { color: muted })
              : react.createElement("span", { style: { color: muted, fontSize: 11, whiteSpace: "nowrap" } }, bit)) : null,
            canJump
              ? scopeLink("未提交 " + files.length, "uncommitted", canLocalJump ? "在右侧栏查看未提交（含未跟踪文件）" : "在右侧栏打开该仓库文件树", { marginLeft: "auto", color: warn, flexShrink: 0 })
              : react.createElement("span", { style: { marginLeft: "auto", color: warn, flexShrink: 0, fontSize: 11, whiteSpace: "nowrap" } }, "未提交 " + files.length),
            canJump ? react.createElement("span", { style: { color: muted, flexShrink: 0 } }, "›") : null
          );
          return react.createElement("div", { key: "repo-" + index }, row, fileGroups(repo, canLocalJump ? "local" : (canExtraJump ? "extra" : null)));
        });

        const commitRows = commitsOpen
          ? latestCommits.map(function (c, i) {
              return react.createElement("div", {
                key: "commit-" + i,
                title: c.repoLabel + " · " + c.subject,
                style: { display: "flex", gap: 5, fontSize: 11, lineHeight: "19px", alignItems: "baseline", marginTop: 2 },
              },
                react.createElement("span", { style: { color: "var(--dsw-alias-state-business-primary)", fontFamily: "monospace", flexShrink: 0 } }, c.hash),
                react.createElement("span", { style: { color: c.active ? secondary : muted, flexShrink: 0, maxWidth: 66, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, c.repo),
                react.createElement("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 } }, c.subject),
                react.createElement("span", { style: { color: muted, flexShrink: 0, fontSize: 11 } }, relTime(c.time))
              );
            })
          : null;

        const repoBlock = data !== null ? react.createElement("div", { className: "dsh-hud-block" },
          react.createElement("div", {
            role: "button", tabIndex: 0,
            onClick: function () { setChangesOpen(!changesOpen); },
            title: changesOpen ? "收起改动" : "展开改动",
            style: { display: "flex", alignItems: "center", gap: 5, margin: "0 0 2px", cursor: "pointer", userSelect: "none", fontSize: 12, lineHeight: "20px", fontWeight: 500, color: secondary },
          },
            icon(ICON_GIT, 12, secondary),
            react.createElement("span", null, "有改动"),
            dirtyRepos.length > 0
              ? react.createElement("span", { style: { fontSize: 11, color: muted, fontWeight: 400 } }, sortedDirty.length + " 个仓库 · " + dirtyFiles + " 个文件")
              : react.createElement("span", { style: { fontSize: 11, color: success, fontWeight: 400 } }, "全部干净"),
            react.createElement("span", { "aria-hidden": "true", style: { marginLeft: "auto", color: muted, fontWeight: 400, fontSize: 11, flexShrink: 0 } }, changesOpen ? "▾" : "▸")
          ),
          changesOpen
            ? (data.git === null
            ? react.createElement("div", { style: { fontSize: 12, color: muted } }, "不是 Git 仓库")
            : repoList.length === 0
              ? react.createElement("div", { style: { fontSize: 12, color: muted } }, "未检测到 Git 仓库")
              : react.createElement("div", null,
                  sortedDirty.map(function (r, i) { return dirtyRows[i]; }),
                  cleanCount > 0
                    ? react.createElement("div", { style: { fontSize: 11, color: muted, marginTop: 1 } }, "另有 " + cleanCount + " 个干净仓库")
                    : null,
                  latestCommits.length > 0
                    ? react.createElement("div", { style: { marginTop: 5 } },
                        react.createElement("button", {
                          type: "button", onClick: function () { setCommitsOpen(!commitsOpen); },
                          style: { border: "none", background: "transparent", padding: 0, fontFamily: "inherit", fontSize: 11, color: muted, cursor: "pointer", display: "flex", alignItems: "center", gap: 4, width: "100%", textAlign: "left" },
                        }, icon(ICON_HISTORY, 11, muted), react.createElement("span", null, "最近提交 " + latestCommits.length), react.createElement("span", { style: { marginLeft: "auto", color: muted } }, commitsOpen ? "▾" : "▸")),
                        commitsOpen ? react.createElement("div", { style: { marginTop: 2, paddingLeft: 4 } }, commitRows) : null
                      )
                    : null
                )
              )
            : null
        ) : null;

        const rawMcp = data && Array.isArray(data.mcp) ? data.mcp : [];
        const mcpList = [];
        for (const item of rawMcp) {
          if (typeof item === "string") mcpList.push({ name: item, state: "unknown" });
          else if (item && typeof item.name === "string") mcpList.push(item);
        }
        let okCount = 0, attachedCount = 0, connectingCount = 0, problemCount = 0, disabledCount = 0, unknownCount = 0;
        for (const m of mcpList) {
          if (m.state === "ok") okCount++;
          else if (m.state === "attached") attachedCount++;
          else if (m.state === "connecting") connectingCount++;
          else if (m.state === "failed" || m.state === "auth") problemCount++;
          else if (m.state === "disabled") disabledCount++;
          else unknownCount++;
        }
        const mcpParts = [];
        if (okCount > 0) mcpParts.push(okCount + " 正常");
        if (attachedCount > 0) mcpParts.push(attachedCount + " 已挂载");
        if (connectingCount > 0) mcpParts.push(connectingCount + " 连接中");
        if (problemCount > 0) mcpParts.push(problemCount + " 异常");
        if (disabledCount > 0) mcpParts.push(disabledCount + " 已停用");
        if (unknownCount > 0) mcpParts.push(unknownCount + " 未知");
        const mcpSummary = data === null ? "…" : (mcpList.length === 0 ? "未配置" : mcpParts.join(" · "));
        const mcpSummaryColor = problemCount > 0 ? errorColor : (connectingCount > 0 ? warn : (okCount > 0 ? success : (attachedCount > 0 ? secondary : muted)));
        const mcpLabelOf = { ok: "正常", attached: "已挂载", connecting: "连接中", auth: "待授权", failed: "异常", disabled: "已停用", unknown: "未知" };
        const mcpColorOf = { ok: success, attached: secondary, connecting: warn, auth: warn, failed: errorColor, disabled: muted, unknown: muted };
        const mcpBlock = data !== null ? react.createElement("div", { className: "dsh-hud-block" },
          react.createElement("div", {
            onClick: mcpList.length > 0 ? function () { setMcpOpen(!mcpOpen); } : undefined,
            style: Object.assign({}, rowBase, { cursor: mcpList.length > 0 ? "pointer" : "default" }),
          },
            icon(ICON_SERVER, 12, secondary),
            react.createElement("span", { style: { fontWeight: 500, color: secondary } }, "MCP"),
            react.createElement("span", { style: { color: mcpSummaryColor, fontSize: 11 } }, mcpSummary),
            mcpList.length > 0 ? react.createElement("span", { style: { marginLeft: "auto", color: muted, fontSize: 11 } }, mcpOpen ? "▾" : "▸") : null
          ),
          mcpOpen && mcpList.length > 0
            ? react.createElement("div", { style: { marginTop: 2 } },
                mcpList.map(function (m, i) {
                  return react.createElement("div", { key: "mcp-" + i, style: Object.assign({}, rowBase, { fontSize: 11, lineHeight: "20px", paddingLeft: 19 }) },
                    react.createElement("span", { style: { width: 5, height: 5, borderRadius: 3, background: mcpColorOf[m.state] || muted, flexShrink: 0 } }),
                    react.createElement("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, m.name),
                    react.createElement("span", { style: { marginLeft: "auto", color: mcpColorOf[m.state] || muted, fontSize: 11 } }, mcpLabelOf[m.state] || "未知")
                  );
                })
              )
            : null
        ) : null;

        const skills = data && Array.isArray(data.skills) ? data.skills : [];
        const skillsBlock = data !== null && skills.length > 0 ? react.createElement("div", { className: "dsh-hud-block" },
          react.createElement("button", {
            type: "button", onClick: function () { setMoreOpen(!moreOpen); },
            style: Object.assign({}, rowBase, { width: "100%", border: "none", background: "transparent", padding: 0, fontFamily: "inherit", color: "inherit", cursor: "pointer", textAlign: "left" }),
          },
            icon(ICON_SKILLS, 12, secondary),
            react.createElement("span", { style: { fontWeight: 500, color: secondary } }, "更多"),
            react.createElement("span", { style: { color: muted, fontSize: 11 } }, "Skills " + skills.length),
            react.createElement("span", { style: { marginLeft: "auto", color: muted, fontSize: 11 } }, moreOpen ? "▾" : "▸")
          ),
          moreOpen
            ? react.createElement("div", { style: { marginTop: 2, display: "flex", flexDirection: "column", gap: 1 } },
                skills.map(function (sk, si) {
                  return react.createElement("div", { key: "skill-" + si, style: { fontSize: 11, lineHeight: "18px", color: secondary, paddingLeft: 19, overflowWrap: "anywhere" } }, sk);
                })
              )
            : null
        ) : null;

        const allOpen = changesOpen && statsOpen && mcpOpen && moreOpen && commitsOpen;
        const toggleAll = function () {
          const next = !allOpen;
          setChangesOpen(next);
          setStatsOpen(next);
          setMcpOpen(next);
          setMoreOpen(next);
          setCommitsOpen(next);
        };
        const footer = react.createElement("div", {
          style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 10, paddingTop: 7, borderTop: "1px solid var(--dsw-alias-border-l1, rgba(0,0,0,0.06))" },
        },
          react.createElement("span", {
            title: version !== null ? "DSH " + version : undefined,
            style: { fontSize: 11, lineHeight: "18px", color: error !== null ? errorColor : muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
          }, error !== null ? "⚠ " + error : (data !== null ? "更新于 " + stamp + (version !== null ? " · v" + version.replace(/^v/, "") : "") : "")),
          react.createElement("div", { style: { display: "flex", alignItems: "center", gap: 5, flexShrink: 0 } },
            isWindow ? null : react.createElement("button", {
              type: "button", onClick: toggleAll, title: allOpen ? "收起全部分块" : "一次性展开全部分块",
              style: { border: "1px solid var(--dsw-alias-border-l1, rgba(0,0,0,0.12))", background: "transparent", color: secondary, borderRadius: 5, cursor: "pointer", fontSize: 11, lineHeight: "18px", padding: "1px 8px", flexShrink: 0 },
            }, allOpen ? "收起全部" : "展开全部"),
            react.createElement("button", {
              type: "button", onClick: refresh, title: "立即刷新",
              style: { border: "1px solid var(--dsw-alias-border-l1, rgba(0,0,0,0.12))", background: "transparent", color: secondary, borderRadius: 5, cursor: "pointer", fontSize: 11, lineHeight: "18px", padding: "1px 8px", flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 3 },
            }, icon(ICON_REFRESH, 11, secondary), react.createElement("span", null, "刷新"))
          )
        );

        const sidebarStyle = { color: "var(--dsw-alias-label-primary)", padding: "10px 12px", boxSizing: "border-box", height: "100%", overflowY: "auto", pointerEvents: "auto" };
        const windowStyle = isWindow && anchor !== null ? {
          position: "fixed",
          left: anchor.left + "px",
          top: anchor.top + "px",
          width: anchor.width + "px",
          maxHeight: anchor.maxHeight + "px",
          overflowY: "auto",
          boxSizing: "border-box",
          // 和官方会话面板/Environment 同一套材质：bg-layer-1 + elevation-panel + radius-lg。
          background: "var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-layer-2, #fff))",
          color: "var(--dsw-alias-label-primary)",
          border: 0,
          borderRadius: "var(--dsw-radius-lg, 16px)",
          boxShadow: "var(--dsw-elevation-panel, 0 10px 28px rgba(0,0,0,0.14))",
          padding: "6px 8px 6px 8px",
          pointerEvents: "auto",
          zIndex: 100,
        } : sidebarStyle;
        const onHudScroll = function () {
          setScrolling(true);
          if (scrollHideTimer.current !== null) clearTimeout(scrollHideTimer.current);
          scrollHideTimer.current = setTimeout(function () { setScrolling(false); scrollHideTimer.current = null; }, 700);
        };
        const scrollClass = "dsh-hud-scroll" + (scrolling ? " is-scrolling" : "");
        const hostProps = isWindow
          ? { style: windowStyle, role: "region", "aria-label": "HUD", className: scrollClass, onScroll: onHudScroll }
          : { style: sidebarStyle, className: scrollClass, onScroll: onHudScroll };

        return react.createElement("div", hostProps,
          isWindow ? react.createElement("div", { style: { display: "flex", alignItems: "center", gap: 5, marginBottom: 2, fontSize: 12, lineHeight: "20px" } },
            icon(ICON_GAUGE, 12, secondary),
            react.createElement("span", { style: { fontSize: 12, fontWeight: 500, color: secondary } }, "HUD"),
            react.createElement("button", {
              type: "button", onClick: toggleAll, title: allOpen ? "收起全部分块" : "一次性展开全部分块",
              style: { marginLeft: "auto", border: "none", background: "transparent", color: muted, cursor: "pointer", fontSize: 11, lineHeight: "18px", padding: "0 2px" },
            }, allOpen ? "收起全部" : "展开全部")
          ) : null,
          data === null && loading
            ? react.createElement("div", { style: { fontSize: 12, color: muted, padding: "4px 0" } }, "读取中…")
            : null,
          data === null && error !== null
            ? react.createElement("div", { style: { fontSize: 12, color: errorColor, padding: "4px 0" } }, "读取失败：" + error)
            : null,
          statsBlock,
          repoBlock,
          mcpBlock,
          skillsBlock,
          footer
        );
      }

      // input.left 状态桥 + 输入框 HUD 开关小按钮（点击打开/关闭 HUD 面板）。
      slots.inject("conversation.input.left", function () {
        return slots.register(
          { name: "conversation.input.left", id: "dsh-hud-state" },
          function (props) {
            const info = react.useSyncExternalStore(subscribeSession, getSessionInfo);
            const [hudTick, setHudTick] = react.useState(0);
            const current = currentSessionOf(props, info);
            const useProjection = props.useProjection;
            const usage = typeof useProjection === "function" ? useProjection("perModelUsage") : undefined;
            const tokenProj = typeof useProjection === "function" ? useProjection("tokenUsage") : undefined;
            const statsProj = typeof useProjection === "function" ? useProjection("sessionStats") : undefined;
            const pressureProj = typeof useProjection === "function" ? useProjection("contextPressure") : undefined;
            const breakdownProj = typeof useProjection === "function" ? useProjection("contextBreakdown") : undefined;
            const planProj = typeof useProjection === "function" ? useProjection("plan") : undefined;
            react.useEffect(function () {
              if (typeof current === "string" && current !== "") emitSession({ sessionId: current });
            }, [current]);
            react.useEffect(function () {
              emitSession({
                modelUsage: usage && typeof usage === "object" ? usage : null,
                tokenUsage: briefTokenUsage(tokenProj),
                sessionStats: briefStats(statsProj),
                contextPressure: briefPressure(pressureProj),
                contextBreakdown: briefBreakdown(breakdownProj),
                planActive: !!(planProj && (planProj.pending ? !planProj.active : planProj.active)),
              });
            }, [usage, tokenProj, statsProj, pressureProj, breakdownProj, planProj]);

            const sidebarMode = readDisplayMode() === "sidebar";
            const pane = sidebarMode ? getSidebarRight() : undefined;
            let isOpen = !sidebarMode && info.hudOpen !== false;
            if (sidebarMode && pane !== undefined) {
              try {
                const active = typeof pane.active === "function" ? pane.active() : undefined;
                isOpen = !!(typeof pane.isExpanded === "function" && pane.isExpanded() && active && active.kind === "dsh-hud");
              } catch (e) { isOpen = false; }
            }
            const toggleHud = function () {
              if (sidebarMode) {
                const right = getSidebarRight();
                if (right === undefined) return;
                try {
                  const active = typeof right.active === "function" ? right.active() : undefined;
                  const expanded = typeof right.isExpanded === "function" ? right.isExpanded() : false;
                  if (expanded && active && active.kind === "dsh-hud" && typeof right.toggleExpanded === "function") right.toggleExpanded();
                  else if (typeof right.openTab === "function") right.openTab("dsh-hud");
                  setHudTick(function (n) { return n + 1; });
                } catch (e) { /* ignore */ }
                return;
              }
              emitSession({ hudOpen: !(getSessionInfo().hudOpen !== false) });
            };
            return react.createElement("button", {
              type: "button",
              className: "dsh-hud-toggle-btn" + (isOpen ? " is-open" : ""),
              onClick: toggleHud,
              title: sidebarMode
                ? (isOpen ? "关闭 HUD 面板（收起右侧栏）" : "打开 HUD 面板（右侧栏标签页）")
                : (isOpen ? "关闭 HUD 面板" : "打开 HUD 面板"),
              "aria-label": "HUD 状态面板",
              "aria-pressed": isOpen ? "true" : "false",
            }, icon(ICON_GAUGE, 14, "currentColor"));
          }
        );
      });

      function getSidebarTabs() {
        try { return ctx.get("sidebarRightTabs"); } catch (e) { return undefined; }
      }
      function getSidebarRight() {
        try { return ctx.get("sidebarRight"); } catch (e) { return undefined; }
      }
      function registerSidebarMode(scope) {
        const tabs = (scope && scope.sidebarRightTabs) || getSidebarTabs();
        if (!tabs || typeof tabs.register !== "function") return;
        ctx.effect(function () {
          return tabs.register({
            id: "dsh-hud",
            kind: "dsh-hud",
            title: function () { return "HUD"; },
            guide: [{ order: 20, title: function () { return "HUD"; }, description: function () { return "跨仓库状态 / MCP / 余额 / 分模型"; } }],
          });
        }, "dsh-hud right-sidebar tab type");
        slots.inject("sidebar.right.pane.tab", function () {
          return slots.register(
            { name: "sidebar.right.pane.tab", key: "dsh-hud" },
            function (p) { return react.createElement(HudView, Object.assign({}, p, { variant: "sidebar" })); }
          );
        });
      }

      // 旧右侧栏 HUD 标签页：始终注册类型 + body。这样切显示方式后，右栏里恢复的旧 HUD 标签
      // 也能读到 view（否则 window 模式下会留着空标签："这类内容还没有可用的查看方式"）。
      let sidebarRegistered = false;
      if (getSidebarTabs() !== undefined) { registerSidebarMode(null); sidebarRegistered = true; }
      else if (typeof ctx.inject === "function") { ctx.inject(["sidebarRightTabs"], registerSidebarMode); sidebarRegistered = true; }

      if (readDisplayMode() !== "sidebar" || !sidebarRegistered) {
        // 默认：shell.overlay 固定层，组件自己按官方会话面板的 rect 定位在它下方。
        slots.inject("shell.overlay", function () {
          return slots.register(
            { name: "shell.overlay", id: "dsh-hud-window" },
            function () { return react.createElement(HudView, { variant: "window" }); }
          );
        });
      }

      // 设置侧边栏页 + 插件卡片
      if (slots !== undefined) {
        slots.inject("settings.section", function () {
          return slots.register(
            { name: "settings.section", id: "dsh-hud-settings", order: 35, label: "HUD" },
            function () { return react.createElement(HudSettingsCard); }
          );
        });
        const ROW_CONFIG_KEY = "dsh-hud#dsh-hud";
        slots.inject("plugins.row.config", function () {
          return slots.register(
            { name: "plugins.row.config", key: ROW_CONFIG_KEY, order: 30, label: "HUD" },
            function () { return react.createElement(HudSettingsCard, { inCard: true }); }
          );
        });
        slots.inject("plugins.bundle.config", function () {
          return slots.register(
            { name: "plugins.bundle.config", key: "dsh-hud", order: 30, label: "HUD" },
            function () { return react.createElement(HudSettingsCard, { inCard: true }); }
          );
        });
      }
    }

    exports.inject = inject;
    exports.apply = apply;
    return module.exports;
  }
});
