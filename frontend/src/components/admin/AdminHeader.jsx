
import { useLocation } from 'react-router-dom'
import './AdminHeader.css'

function AdminHeader() {
    const location = useLocation()

    const pageTitles = {
        '/admin': 'Tổng quan',
        '/admin/foods': 'Quản lý món ăn',
        '/admin/categories': 'Danh mục món ăn',
        '/admin/provinces': 'Quản lý tỉnh thành',
        '/admin/restaurants': 'Quản lý quán ăn',
        '/admin/submissions': 'Đề cử từ người dùng',
        '/admin/reviews': 'Quản lý đánh giá',
        '/admin/users': 'Quản lý người dùng'
    }

    const title = pageTitles[location.pathname] || 'Quản trị hệ thống'

    return (
        <header className="admin-header">
            <div className="admin-header-title">
                <h1>{title}</h1>
                <p>Chào mừng bạn đến với hệ thống quản trị FoodTrip</p>
            </div>

            <div className="admin-header-user">
                <div className="admin-avatar">A</div>
                <div>
                    <strong>Administrator</strong>
                    <span>Quản trị viên</span>
                </div>
            </div>
        </header>
    )
}

export default AdminHeader
