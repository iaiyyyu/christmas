# 种一棵圣诞树

一个网页，用来亲手捏一棵粒子圣诞树：

- **会呼吸的粒子**：每一颗针叶都在渐隐渐显，明暗一阵一阵从树上流过去，偶尔闪一下；可以关掉。
- **树形**：八种树（经典、森林树、灯串塔、螺旋、光带、双带、爱心、星河），骨架写在 `js/forms.js`；再用滑块调高矮、胖瘦、轮廓、茂密、下垂、分层和随性；一圈圈绕的树还能调圈数。
- **颜色**：单色、撞色、渐变，或者自己挑颜色。彩灯、积雪、红果、闪点都能调。
- **树顶**：五角星、北极星、小鹿、白鸽、天使、大蝴蝶结、雪花、爱心、月亮、铃铛、雪人，或者自己的图片。大小可以调，颜色可以自己挑。
- **装饰**：十几种挂饰，点树上就挂，按住可以挪。还可以在树上绕珠链、丝带或灯串。
- **背景**：自己的照片、自选颜色，或者现成的夜空。用照片时，把树拖到想要的位置，两指捏合改大小，树的明暗会跟着照片走。
- **保存**：连背景一起存成图片或 GIF，也可以只存树（透明 PNG、APNG、GIF），或者复制一条分享链接。
- 左上角的撤销对所有改动都有用。

整个网站是纯静态页面，不需要服务器，你的树和导入的照片只存在自己的浏览器里，不会上传。

## 放到 GitHub Pages

1. 把这个文件夹里的所有文件放进一个 GitHub 仓库的根目录。
2. 打开仓库的 **Settings → Pages**。
3. 在 **Build and deployment** 下，Source 选 **Deploy from a branch**，Branch 选 `main`，目录选 `/ (root)`，然后点 Save。
4. 等一两分钟，网址会显示在同一页，形如 `https://你的用户名.github.io/仓库名/`。

## 送人的链接

链接里只记这棵树和哪一套搭配不一样，按位压缩（`js/link.js`），不需要服务器。`js/link.js` 里各个列表的顺序不能改，`js/themes.js` 里每套搭配的 `d` 也不能改，不然以前发出去的链接会变样。

## 字体

写给对方的话可以选 21 种免费字体（`js/fonts.js` 的 GROUPS 决定显示哪些），放在 `fonts/`，授权见 `fonts/LICENSES.md`。中文字体切成一百来块接在一个 `.bin` 里，`js/fonts.js` 只下载这句话用到的几块。

## 配乐

We Wish You a Merry Christmas、Jingle Bells 和平安夜都是没有版权的传统曲子，八音盒版本由 `js/music.js` 合成，录好放在 `audio/`。

## 树顶的粒子模型

小鹿、白鸽、天使、大蝴蝶结、雪花、月亮、铃铛和雪人放在 `js/models/` 里，每个约 1.6 万个点，用到时才下载。它们是从 AI 生成的图片算出来的：先用 [Depth Anything V2 Small](https://github.com/DepthAnything/Depth-Anything-V2)（Apache-2.0）估出每一处的前后，再把点均匀地撒在表面上。

导入自己的图片时，由 `js/import.js` 当场变成同样的粒子模型：去掉背景，按轮廓鼓出厚度，按明暗推出凹凸，再均匀撒点。背景去不掉的照片会加一个金色相框。全部在浏览器里算，图片不会上传。

## 用到的开源库

这几个库都放在 `vendor/` 里，许可证都是 MIT：

- [UPNG.js](https://github.com/photopea/UPNG.js)：生成 APNG 动图
- [pako](https://github.com/nodeca/pako)：压缩
- [gifenc](https://github.com/mattdesl/gifenc)：生成 GIF 动图
- [mp4-muxer](https://github.com/Vanilagy/mp4-muxer)（MIT）：把视频和声音装进 MP4

改完文件、上线之前跑一次 `python3 bump.py`，访客刷新就能看到新版。
