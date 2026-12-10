// ==UserScript==
// @name         网易云音乐互助播放脚本
// @namespace    http://tampermonkey.net/
// @version      4.12.9
// @description  网易云互助播放，支持 LDC 红包、钱包与互助功能。
// @author       Netease Music Helper
// @license      Copyright Netease Music Helper
// @updateURL    https://netease-music-userscript.pages.dev/userscript/latest.user.js
// @downloadURL  https://netease-music-userscript.pages.dev/userscript/latest.user.js
// @require      https://netease-music-userscript.pages.dev/userscript/latest.user.js?v=4.12.10
// @match        *://music.163.com/*
// @match        *://linux.do/latest*
// @match        *://roiding.dpdns.org/register*
// @match        *://roiding.dpdns.org/credit-cdk*
// @match        *://netease.ran-ding.gq/register*
// @match        *://netease.ran-ding.gq/credit-cdk*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @grant        GM_cookie
// @grant        GM_addStyle
// @grant        unsafeWindow
// @connect      roiding.dpdns.org
// @connect      netease.ran-ding.gq
// @connect      wanproxy.127.net
// @connect      127.net
// @connect      interface.music.163.com
// @connect      interface3.music.163.com
// ==/UserScript==

// 过渡版本：4.12.7。功能由 @require 指向的 Pages 正式版提供。
// 下一次 Tampermonkey 检查更新时会安装 Pages 上的独立版本。
