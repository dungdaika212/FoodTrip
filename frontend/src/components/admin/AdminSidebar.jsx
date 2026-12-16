
import { NavLink, Link } from 'react-router-dom'
import './AdminSidebar.css'

function AdminSidebar() {
  const menuItems = [
    {
      title: 'Tổng quan',
      path: '/admin',
      icon: '⌂',
      end: true
    },
    {
      title: 'Quản lý món ăn',
      path: '/admin/foods',
      icon: '🍜'
    },
    {
      title: 'Danh mục món ăn',
      path: '/admin/categories',
      icon: '▦'
    },
    {
      title: 'Tỉnh thành',
      path: '/admin/provinces',
      icon: '⌖'
    },
    {
      title: 'Quán ăn',
      path: '/admin/restaurants',
      icon: '♧'
    },
    {
      title: 'Đề cử từ người dùng',
      path: '/admin/submissions',
      icon: '✉'
    },
    {
      title: 'Đánh giá',
      path: '/admin/reviews',
      icon: '☆'
    },
    {
      title: 'Người dùng',
      path: '/admin/users',
      icon: '♙'
    }
  ]

  return (
    <aside className="admin-sidebar">
      <div className="admin-sidebar-logo">
        <h2>FoodTrip</h2>
        <span>ADMINISTRATION</span>
      </div>

      <div className="admin-sidebar-menu">
        <p className="admin-menu-heading">MENU QUẢN LÝ</p>

        {menuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span className="admin-menu-icon">{item.icon}</span>
            <span>{item.title}</span>
          </NavLink>
        ))}
      </div>

      <div className="admin-sidebar-bottom">
        <Link to="/" className="admin-home-link">
          <span>←</span>
          <span>Về trang chủ</span>
        </Link>

        <div className="admin-sidebar-footer">
          <p>FoodTrip Admin</p>
          <span>Quản trị hệ thống</span>
        </div>
      </div>
    </aside>
  )
}

export default AdminSidebar
