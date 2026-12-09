# 影之刃零动作过渡

PBZModLoader 脚本，为闪避和翻墙 Montage 增加混入、混出时间。默认下限为闪避 45/75 毫秒、翻墙 70/105 毫秒。已有的较长过渡会保留，新增时间上限为动画长度的 20%。

## 安装

先安装与游戏版本兼容的 PBZModLoader。将 `main.js` 放到游戏目录下的 `ProjectPBZ/PBZModLoader/mods/PBZAnimationTransitions/main.js`。卸载时退出游戏，移走该 Mod 文件夹。[PBZModLoader 安装说明](https://github.com/zoneoflkf/PBZModLoader)

## 调试

- 默认根据本地玩家播放的 Montage 名称匹配。首次识别发生在播放开始后，混入调整从该资源下次播放起生效。
- 有漏匹配时，把 `logMontages` 设为 `true`，分别做一次闪避和翻墙，在加载器日志中找 `[PBZAnimationTransitions] observed`。把对应的完整对象路径填入 `dodgePaths` 和 `vaultPaths` 后重启。将 `matchNames` 设为 `false` 可只修改这些路径。
- 调整在内存中作用于动画资源。同场景中其他角色若共用命中的 Montage，也可能受到影响。
- 游戏内待验证。建议对照原版观察连续闪避、翻墙落地和落地接跑，尤其检查位移与动作取消时机。
