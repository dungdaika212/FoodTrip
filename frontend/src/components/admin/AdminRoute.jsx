
import { Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'

function AdminRoute({ children }) {
    const { user, isAdmin, authLoading, openLogin } = useAuth()

    useEffect(() => {
        if (!authLoading && !user) {
            openLogin()
        }
    }, [authLoading, user, openLogin])

    // Chờ kiểm tra đăng nhập
    if (authLoading) {
        return null
    }

    // Chưa đăng nhập: mở popup đăng nhập
    if (!user) {
        return null
    }

    // Đã đăng nhập nhưng không có quyền admin
    if (!isAdmin) {
        return <Navigate to="/" replace />
    }

    // Có quyền admin
    return children
}

export default AdminRoute
