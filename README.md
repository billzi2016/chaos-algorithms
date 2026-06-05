# Chaos Algorithms

这个仓库用于放置一组典型的混沌系统实验，包括吸引子、经典力学系统、电路混沌和多体引力系统。

## 当前目录

```text
chaos-algorithms/
├── lorenz-chaos/      # 洛伦兹系统（3D 吸引子轨迹）
├── 3-body/            # 三体问题（实时 HTML/JS/CSS 仿真实验）
├── n-body/            # N 体模拟（大规模星体碰撞/运动）
├── chua_circuit/      # 蔡氏电路（预留）
└── double_pendulum/   # 混沌双摆（预留）
```

## 洛伦兹系统示例

下面这个 GIF 来自 `lorenz-chaos/render_lorenz.py` 生成的轨迹动画：

![洛伦兹吸引子轨迹](./lorenz-chaos/lorenz_trajectory.gif)

## 模块说明

- `lorenz-chaos/`
  - 使用 Python 生成洛伦兹吸引子轨迹
  - 当前目录内包含 `README.md`、脚本和导出的 GIF
  - 目前是仓库里唯一保留并允许提交的 GIF 产物

- `3-body/`
  - 使用 `HTML + CSS + JavaScript` 实时渲染三体问题
  - 当前实现为实验台式界面，重点展示特殊构型与混沌代表案例
  - 不生成大体积动画文件，直接在浏览器里观察特殊构型和混沌行为
  - 目前已包含：
    - Lagrange 等边解
    - Euler 共线解
    - 8 字轨道
    - Pythagorean 三体
    - 双星 + 第三体
    - 第三体逃逸
    - 交换主导 / 强散射
    - 高混沌代表案例

- `n-body/`
  - 作为更高粒度的多体仿真实验目录使用
  - 预留给大规模引力系统、粒子团簇、碰撞与聚团等模拟

- `chua_circuit/`
  - 预留给蔡氏电路混沌模拟
  - 后续可扩展时序图、相图、分岔行为与参数扫描

- `double_pendulum/`
  - 预留给双摆混沌运动仿真
  - 后续可扩展角度演化、相空间、能量变化与初值敏感性展示

## 使用方式

- `lorenz-chaos/`
  - 进入目录后运行 `python3 render_lorenz.py`
  - 使用本机已有绘图库导出 GIF

- `3-body/`
  - 直接在浏览器中打开 `index.html`
  - 页面内可切换案例、暂停、重置、调速和开关轨迹显示

- 其他目录
  - 当前主要作为后续实现占位，并已补充说明文档

## 设计取向

- Python 模块优先用于离线轨迹生成或方程实验
- 浏览器模块优先用于实时交互展示，避免仓库积累过大的媒体文件
- 目录说明会尽量先写清楚“目标做什么”，再逐步补实现

## 说明

- 当前仅保留一个可提交的 GIF：`lorenz-chaos/lorenz_trajectory.gif`
- 其他 GIF 默认通过 `.gitignore` 排除，避免仓库体积持续膨胀
