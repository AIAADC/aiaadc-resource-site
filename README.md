# AIAADC 学习资源库门户（v4）

华中科技大学人工智能与自动化学院 · 学业发展与支持中心（AIAADC）官方课程资源导航与在线阅读站：

- **在线访问**：https://aiaadc.github.io/aiaadc-resource-site/
- **GitHub 组织**：https://github.com/AIAADC

## 核心功能

- **分年级课程目录树**：大一 / 大二 / 大三 / 笔记与专题四级展开（《大学物理》已按上册/下册拆分），点击即在右侧全屏浏览目录与文件，默认隐藏 `.tex` 源码避免刷题列表冗杂（仍保留在各 GitHub 仓库中，搜索 `tex` 即可检索）。
- **77 套 / 154 份 v2.1 双卷配套真题与解析**（共 1,740 页）：每套均配齐**偶数页零剧透空白打印卷**与**原卷直排参考答案解析**，支持按年级筛选、实时搜索、站内一键互切阅读与直下打印。
- **内置多格式在线阅读器（`PDF·PPT`）**：
  - PDF（PDF.js 逐页高清渲染、独立滚动锁定、贴边全宽阅读）
  - PPT / Word（微软 Office / Google 文档双引擎切换 + 新标签打开）
  - Markdown（GFM 排版渲染）、代码 / TeX（行号等宽）与图片缩放预览
  - 支持直接拖拽本地文件零上传离线阅读
- **批注、笔记、导出与 AI 助教预留**：支持荧光笔、自由画笔、疑问便签、页标记（不会/重点）、`pdf-lib` 导出带批注 PDF、导出 `.md` / `.json`、退出未导出提醒弹窗，以及一键复制 AI 复盘 Prompt / 导出当前页标注图 PNG（已在 `config.js` 预留 OpenAI 兼容接口槽位）。
- **留言便签墙与投稿审核台**：公开五色便签墙 + 资料上传拖拽预览 + 管理员审核工作台（支持接入自定义后端 API 或 GitHub Token 登录）。
- **贡献者致谢名录**：完整收录 17 组学生/校友/团队致谢与 14 位 GitHub 维护者（直连 `avatars.githubusercontent.com` 头像）。

## 数据同步

仓库数据文件位于 `data/`（`resources.json`、`files-index.json`、`exams-mount.json`、`contributors.json`），可通过 `scripts/sync-from-live-repos.py` 从最新 `main` 分支重新生成；推送到 `main` 后由 `.github/workflows/sync-and-deploy.yml` 自动部署至 GitHub Pages。
