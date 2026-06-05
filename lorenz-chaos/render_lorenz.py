"""
用途说明：
这个脚本用于数值积分洛伦兹系统，并把三维轨迹渲染成 GIF 动画。

输出结果：
- 在当前脚本所在目录生成 `lorenz_trajectory.gif`

依赖说明：
- Python 3
- matplotlib
- pillow

运行方式：
- 直接执行：python3 render_lorenz.py
"""

from pathlib import Path

import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter
from matplotlib import font_manager
from mpl_toolkits.mplot3d import Axes3D  # noqa: F401  # 触发 Matplotlib 的 3D 投影注册
import numpy as np


# 这组参数是经典洛伦兹系统常用的一套取值。
# 意图：使用容易形成“蝴蝶轨迹”的参数，确保渲染结果具有代表性。
SIGMA = 10.0
RHO = 28.0
BETA = 8.0 / 3.0

# 数值积分相关参数。
# 意图：在动画流畅度、轨迹精细度和生成速度之间取得平衡。
TIME_STEP = 0.01
TOTAL_STEPS = 6000
FRAME_STRIDE = 10
FPS = 18
VIEW_ROTATION_PER_FRAME = 0.22


def configure_chinese_font() -> None:
    """
    为 Matplotlib 选择可用的中文字体。

    意图：
    当前机器是 macOS，并且之前导出 GIF 时出现了中文缺字告警，
    因此这里显式尝试系统里常见的中文字体，避免标题乱码。

    内容：
    - 按优先级依次查找若干常见中文字体
    - 找到后写入 Matplotlib 的 sans-serif 配置
    - 同时关闭负号乱码问题
    """
    candidate_fonts = [
        "PingFang SC",
        "Hiragino Sans GB",
        "Heiti SC",
        "Songti SC",
        "STHeiti",
        "Arial Unicode MS",
    ]

    available_font = None
    for font_name in candidate_fonts:
        try:
            font_manager.findfont(font_name, fallback_to_default=False)
            available_font = font_name
            break
        except ValueError:
            continue

    if available_font is not None:
        plt.rcParams["font.sans-serif"] = [available_font]

    plt.rcParams["axes.unicode_minus"] = False


def lorenz_derivatives(point: np.ndarray) -> np.ndarray:
    """
    计算洛伦兹系统在某一点上的导数。

    意图：
    把洛伦兹微分方程单独封装出来，让“数学模型”和“动画逻辑”分离，
    这样后面如果想替换参数或方法，会更容易维护。

    内容：
    输入 point = [x, y, z]
    输出对应时刻的 [dx/dt, dy/dt, dz/dt]
    """
    x, y, z = point
    dx = SIGMA * (y - x)
    dy = x * (RHO - z) - y
    dz = x * y - BETA * z
    return np.array([dx, dy, dz], dtype=float)


def integrate_lorenz(initial_point: np.ndarray) -> np.ndarray:
    """
    使用四阶 Runge-Kutta 方法积分洛伦兹系统。

    意图：
    生成足够平滑、稳定的轨迹点序列，避免使用过于粗糙的方法导致动画抖动
    或轨迹形状偏差太大。

    内容：
    - 从初始点出发
    - 连续推进 TOTAL_STEPS 次
    - 返回形状为 (TOTAL_STEPS + 1, 3) 的三维轨迹数组
    """
    points = np.empty((TOTAL_STEPS + 1, 3), dtype=float)
    points[0] = initial_point

    for step in range(TOTAL_STEPS):
        current = points[step]

        # 四阶 Runge-Kutta 的四个采样斜率。
        # 意图：在一步时间推进里更准确地近似连续系统的变化。
        k1 = lorenz_derivatives(current)
        k2 = lorenz_derivatives(current + 0.5 * TIME_STEP * k1)
        k3 = lorenz_derivatives(current + 0.5 * TIME_STEP * k2)
        k4 = lorenz_derivatives(current + TIME_STEP * k3)

        # 按 RK4 公式合成下一步位置。
        # 内容：这是当前点在时间步长 TIME_STEP 之后的近似解。
        points[step + 1] = current + (TIME_STEP / 6.0) * (k1 + 2 * k2 + 2 * k3 + k4)

    return points


def create_animation(points: np.ndarray, output_path: Path) -> None:
    """
    把积分得到的轨迹渲染为 GIF。

    意图：
    把“轨迹计算”和“可视化输出”解耦，后续如果想改成 PNG 序列、
    MP4 或交互式显示，只需要替换这个函数。

    内容：
    - 创建 3D 坐标轴
    - 按帧逐步延长轨迹
    - 同时让视角缓慢旋转，增强空间感
    - 最终输出为 GIF 文件
    """
    frame_count = (len(points) - 1 + FRAME_STRIDE - 1) // FRAME_STRIDE

    figure = plt.figure(figsize=(8, 6), dpi=120)
    axis = figure.add_subplot(111, projection="3d")

    # 先根据整条轨迹的范围设定坐标边界。
    # 意图：避免动画过程中坐标轴反复缩放，影响观看稳定性。
    x_values = points[:, 0]
    y_values = points[:, 1]
    z_values = points[:, 2]

    axis.set_xlim(x_values.min(), x_values.max())
    axis.set_ylim(y_values.min(), y_values.max())
    axis.set_zlim(z_values.min(), z_values.max())

    # 使用中文标题和坐标轴说明，保持展示内容与需求一致。
    axis.set_title("洛伦兹吸引子轨迹", fontsize=16, pad=18)
    axis.set_xlabel("X")
    axis.set_ylabel("Y")
    axis.set_zlabel("Z")

    # 设置较深背景和高对比色，让轨迹在 GIF 中更清晰。
    # 意图：压缩为 GIF 后颜色层次有限，高对比更容易保留细节。
    figure.patch.set_facecolor("#0f172a")
    axis.set_facecolor("#111827")
    axis.xaxis.label.set_color("white")
    axis.yaxis.label.set_color("white")
    axis.zaxis.label.set_color("white")
    axis.title.set_color("white")
    axis.tick_params(colors="white")

    line, = axis.plot([], [], [], color="#38bdf8", linewidth=1.3, antialiased=True)
    head, = axis.plot([], [], [], marker="o", color="#f97316", markersize=4)

    def update(frame_index: int):
        """
        更新单帧画面。

        意图：
        每次只展示轨迹到当前帧为止的部分，形成“轨迹逐渐生长”的动画效果。
        """
        # 每一帧都使用“截至当前时刻的全部积分点”来画线，而不是只画抽样点。
        # 意图：这样既能控制 GIF 总帧数，又能显著减轻线条看起来像折线的问题。
        end_index = min((frame_index + 1) * FRAME_STRIDE, len(points))
        current_points = points[:end_index]

        line.set_data(current_points[:, 0], current_points[:, 1])
        line.set_3d_properties(current_points[:, 2])

        last_point = current_points[-1]
        head.set_data([last_point[0]], [last_point[1]])
        head.set_3d_properties([last_point[2]])

        # 缓慢旋转视角，让三维结构更直观。
        # 内容：仰角固定，方位角随帧数逐步变化。
        axis.view_init(elev=24, azim=35 + frame_index * VIEW_ROTATION_PER_FRAME)
        return line, head

    animation = FuncAnimation(
        figure,
        update,
        frames=frame_count,
        interval=1000 / FPS,
        blit=False,
    )

    animation.save(output_path, writer=PillowWriter(fps=FPS))
    plt.close(figure)


def main() -> None:
    """
    主流程入口。

    意图：
    统一管理脚本执行步骤，让阅读者一眼看出“先算轨迹，再存动画”的流程。
    """
    script_dir = Path(__file__).resolve().parent
    output_path = script_dir / "lorenz_trajectory.gif"
    configure_chinese_font()

    # 选择一个经典初值。
    # 内容：这个初始点能较快进入具有代表性的混沌轨迹形态。
    initial_point = np.array([0.0, 1.0, 1.05], dtype=float)

    points = integrate_lorenz(initial_point)
    create_animation(points, output_path)

    print(f"GIF 已生成：{output_path}")


if __name__ == "__main__":
    main()
