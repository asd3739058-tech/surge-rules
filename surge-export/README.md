# Surge 配置导出（2026-12-15）

## 配置导入
Surge → 配置 → 从 URL 下载：
https://raw.githubusercontent.com/asd3739058-tech/surge-rules/main/surge-export/Aegis_Sukka_export.conf

## 导入后必须手动填的占位符（CHANGE_ME）
仓库是公开的，所以密钥全部替换成了占位符，导入后在配置文本里搜索 CHANGE_ME 逐个填回：
1. [General] http-api 的密码
2. [Proxy] US-Ohio-Trojan 的 password、US-Ohio-VLESS 的 username（UUID）、台湾 01 [HiNet] 的 password
3. [Proxy Group] 我的节点 的 policy-path（订阅链接）
4. [MITM] ca-passphrase 改成自己的，并重新生成 CA、安装并信任证书（旧 ca-p12 未导出）

## 模块
见 MODULES.md，逐个 Install from URL。模块的脚本数据（签到授权等 persistentStore）不在导出范围内，新 Surge 上需要重新授权。

## Tailscale
配置里 [Tailscale my-tailnet] 为交互登录，新 Surge 首次启用时需要在策略里重新登录，会注册成新设备。
