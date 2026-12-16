
import { useEffect, useState } from 'react'
import {
    ResponsiveContainer,
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend
} from 'recharts'

import './DashboardPage.css'
import API_BASE_URL from '../../config/api'

const API = `${API_BASE_URL}/dashboard.php`

function DashboardPage() {
    const [stats, setStats] = useState({
        total_foods: 0,
        total_restaurants: 0,
        total_users: 0,
        total_reviews: 0,
        total_categories: 0,
        pending_submissions: 0,
        monthly_activity: [],
        recent_activity: []
    })

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        fetch(API)
            .then(res => {
                if (!res.ok) {
                    throw new Error('Không thể kết nối API Dashboard')
                }

                return res.json()
            })
            .then(result => {
                if (!result.success) {
                    throw new Error(result.message || 'Không thể tải thống kê')
                }

                setStats(result.data)
            })
            .catch(err => {
                setError(err.message)
            })
            .finally(() => {
                setLoading(false)
            })
    }, [])

    const statItems = [
        {
            title: 'Tổng món ăn',
            value: stats.total_foods,
            icon: '🍜',
            color: 'orange'
        },
        {
            title: 'Quán ăn',
            value: stats.total_restaurants,
            icon: '🏠',
            color: 'blue'
        },
        {
            title: 'Người dùng',
            value: stats.total_users,
            icon: '👤',
            color: 'purple'
        },
        {
            title: 'Đánh giá',
            value: stats.total_reviews,
            icon: '⭐',
            color: 'yellow'
        },
        {
            title: 'Danh mục',
            value: stats.total_categories,
            icon: '▦',
            color: 'green'
        },
        {
            title: 'Đề cử chờ duyệt',
            value: stats.pending_submissions,
            icon: '📨',
            color: 'red'
        }
    ]


    const monthlyActivity = stats.monthly_activity || []
    const recentActivity = stats.recent_activity || []

    // ICON THEO LOẠI HOẠT ĐỘNG
    const getActivityIcon = (type) => {
        const icons = {
            food: '🍜',
            restaurant: '🏠',
            review: '⭐',
            submission: '📨'
        }

        return icons[type] || '📌'
    }

    // TÊN LOẠI HOẠT ĐỘNG
    const getActivityType = (type) => {
        const names = {
            food: 'Món ăn',
            restaurant: 'Quán ăn',
            review: 'Đánh giá',
            submission: 'Đề cử'
        }

        return names[type] || 'Hoạt động'
    }

    // TRẠNG THÁI ĐỀ CỬ
    const getSubmissionStatus = (status) => {
        const statuses = {
            pending: 'Chờ duyệt',
            approved: 'Đã duyệt',
            rejected: 'Đã từ chối'
        }

        return statuses[status] || ''
    }

    // ĐỊNH DẠNG THỜI GIAN
    const formatDate = (date) => {
        if (!date) return ''

        const normalizedDate = date.replace(' ', 'T')
        const parsedDate = new Date(normalizedDate)

        if (Number.isNaN(parsedDate.getTime())) {
            return date
        }

        return parsedDate.toLocaleString('vi-VN')
    }

    return (
        <div className="admin-dashboard">

            {/* CHÀO MỪNG */}
            <div className="dashboard-welcome">
                <div>
                    <span className="dashboard-eyebrow">
                        FOODTRIP MANAGEMENT
                    </span>

                    <h2>Tổng quan hệ thống</h2>

                    <p>
                        Quản lý nội dung và hoạt động của website FoodTrip
                        tại một nơi.
                    </p>
                </div>

                <div className="dashboard-welcome-icon">🍽️</div>
            </div>

            {/* THỐNG KÊ */}
            <div className="dashboard-stats-heading">
                <div>
                    <h3>Thống kê tổng quan</h3>
                    <p>Dữ liệu được lấy trực tiếp từ hệ thống</p>
                </div>
            </div>

            {loading ? (
                <div className="dashboard-message">
                    Đang tải dữ liệu thống kê...
                </div>
            ) : error ? (
                <div className="dashboard-error">
                    Không thể tải thống kê: {error}
                </div>
            ) : (
                <div className="dashboard-stats-grid">
                    {statItems.map(item => (
                        <div
                            className="dashboard-stat-card"
                            key={item.title}
                        >
                            <div className={`dashboard-stat-icon ${item.color}`}>
                                {item.icon}
                            </div>

                            <div className="dashboard-stat-info">
                                <p>{item.title}</p>
                                <h3>
                                    {Number(item.value).toLocaleString('vi-VN')}
                                </h3>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* BIỂU ĐỒ */}
            {!loading && !error && (
                <div className="dashboard-chart-section">
                    <div className="dashboard-chart-heading">
                        <div>
                            <h3>Hoạt động hệ thống</h3>
                            <p>
                                Thống kê món ăn và đánh giá trong 6 tháng gần nhất
                            </p>
                        </div>

                        <span className="dashboard-chart-label">
                            6 tháng gần đây
                        </span>
                    </div>

                    <div className="dashboard-chart">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart
                                data={monthlyActivity}
                                margin={{
                                    top: 15,
                                    right: 20,
                                    left: 0,
                                    bottom: 5
                                }}
                            >
                                <CartesianGrid
                                    strokeDasharray="3 3"
                                    vertical={false}
                                    stroke="#eee8e2"
                                />

                                <XAxis
                                    dataKey="month"
                                    tick={{ fill: '#78716c', fontSize: 12 }}
                                    axisLine={false}
                                    tickLine={false}
                                />

                                <YAxis
                                    allowDecimals={false}
                                    tick={{ fill: '#78716c', fontSize: 12 }}
                                    axisLine={false}
                                    tickLine={false}
                                />

                                <Tooltip />
                                <Legend />

                                <Line
                                    type="monotone"
                                    dataKey="foods"
                                    name="Món ăn mới"
                                    stroke="#e87936"
                                    strokeWidth={3}
                                    dot={{ r: 4 }}
                                    activeDot={{ r: 6 }}
                                />

                                <Line
                                    type="monotone"
                                    dataKey="reviews"
                                    name="Đánh giá mới"
                                    stroke="#64748b"
                                    strokeWidth={3}
                                    dot={{ r: 4 }}
                                    activeDot={{ r: 6 }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}

            {/* HOẠT ĐỘNG GẦN ĐÂY */}
            {!loading && !error && (
                <div className="dashboard-activity-section">
                    <div className="dashboard-activity-heading">
                        <div>
                            <h3>Hoạt động gần đây</h3>
                            <p>Những hoạt động mới nhất trên FoodTrip</p>
                        </div>

                        <span className="dashboard-activity-count">
                            {recentActivity.length} hoạt động
                        </span>
                    </div>

                    {recentActivity.length === 0 ? (
                        <div className="dashboard-activity-empty">
                            Chưa có hoạt động nào.
                        </div>
                    ) : (
                        <div className="dashboard-activity-list">
                            {recentActivity.map((activity, index) => (
                                <div
                                    className="dashboard-activity-item"
                                    key={`${activity.type}-${activity.created_at}-${index}`}
                                >
                                    <div className={`dashboard-activity-icon ${activity.type}`}>
                                        {getActivityIcon(activity.type)}
                                    </div>

                                    <div className="dashboard-activity-content">
                                        <div className="dashboard-activity-title">
                                            <h4>{activity.title}</h4>

                                            <span className="dashboard-activity-type">
                                                {getActivityType(activity.type)}
                                            </span>
                                        </div>

                                        <p>{activity.description}</p>

                                        <span className="dashboard-activity-date">
                                            {formatDate(activity.created_at)}
                                        </span>
                                    </div>

                                    {activity.type === 'submission' && (
                                        <span className={`dashboard-submission-status ${activity.status}`}>
                                            {getSubmissionStatus(activity.status)}
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}


        </div>
    )
}

export default DashboardPage
