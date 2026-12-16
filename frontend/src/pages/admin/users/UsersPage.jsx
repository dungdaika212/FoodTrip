
import { useEffect, useState } from 'react';
import './UsersPage.css';
import API_BASE_URL from '../../../config/api';

const API = `${API_BASE_URL}/users.php`;

function UsersPage() {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [keyword, setKeyword] = useState('');
    const [role, setRole] = useState('');
    const [status, setStatus] = useState('');

    const fetchUsers = async () => {
        try {
            setLoading(true);

            const params = new URLSearchParams();

            if (keyword.trim()) params.append('keyword', keyword.trim());
            if (role) params.append('role', role);
            if (status) params.append('status', status);

            const response = await fetch(`${API}?${params.toString()}`);
            const result = await response.json();

            if (result.success) {
                setUsers(result.data || []);
            } else {
                alert(result.message || 'Không thể tải người dùng!');
            }
        } catch (error) {
            console.error(error);
            alert('Lỗi kết nối API người dùng!');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsers();
    }, [keyword, role, status]);

    const handleUpdate = async (user, data) => {
        const message = data.status
            ? (data.status === 'locked'
                ? 'Bạn muốn khóa tài khoản này?'
                : 'Bạn muốn mở khóa tài khoản này?')
            : `Bạn muốn đổi quyền tài khoản thành ${data.role}?`;

        if (!window.confirm(message)) return;

        try {
            const response = await fetch(API, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    id: user.id,
                    ...data
                })
            });

            const result = await response.json();

            if (result.success) {
                alert(result.message);
                fetchUsers();
            } else {
                alert(result.message || 'Cập nhật thất bại!');
            }
        } catch (error) {
            console.error(error);
            alert('Lỗi khi cập nhật người dùng!');
        }
    };

    const handleDelete = async (user) => {
        if (!window.confirm(
            `Bạn có chắc chắn muốn xóa tài khoản ${user.full_name}?`
        )) return;

        try {
            const response = await fetch(API, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ id: user.id })
            });

            const result = await response.json();

            if (result.success) {
                alert(result.message);
                fetchUsers();
            } else {
                alert(result.message || 'Xóa tài khoản thất bại!');
            }
        } catch (error) {
            console.error(error);
            alert('Lỗi khi xóa tài khoản!');
        }
    };

    const formatDate = (date) => {
        if (!date) return '—';

        return new Date(date).toLocaleDateString('vi-VN');
    };

    const totalUsers = users.length;
    const totalAdmins = users.filter(user => user.role === 'admin').length;
    const totalLocked = users.filter(user => user.status === 'locked').length;

    return (
        <div className="users-page">

            <div className="users-page-heading">
                <div>
                    <h1>Quản lý người dùng</h1>
                    <p>Quản lý tài khoản và quyền truy cập hệ thống</p>
                </div>

                <button
                    className="users-refresh-btn"
                    onClick={fetchUsers}
                >
                    ↻ Làm mới
                </button>
            </div>

            <div className="users-stats">
                <div className="users-stat-card">
                    <span>Tổng người dùng</span>
                    <strong>{totalUsers}</strong>
                </div>

                <div className="users-stat-card">
                    <span>Tài khoản Admin</span>
                    <strong>{totalAdmins}</strong>
                </div>

                <div className="users-stat-card">
                    <span>Tài khoản bị khóa</span>
                    <strong>{totalLocked}</strong>
                </div>
            </div>

            <div className="users-filter">
                <input
                    type="text"
                    placeholder="Tìm kiếm theo tên hoặc email..."
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                />

                <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                >
                    <option value="">Tất cả quyền</option>
                    <option value="admin">Admin</option>
                    <option value="user">User</option>
                </select>

                <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                >
                    <option value="">Tất cả trạng thái</option>
                    <option value="active">Đang hoạt động</option>
                    <option value="locked">Đã khóa</option>
                </select>
            </div>

            <div className="users-table-container">
                <table className="users-table">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Thông tin tài khoản</th>
                            <th>Vai trò</th>
                            <th>Đánh giá</th>
                            <th>Yêu thích</th>
                            <th>Trạng thái</th>
                            <th>Ngày đăng ký</th>
                            <th>Thao tác</th>
                        </tr>
                    </thead>

                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="8" className="users-empty">
                                    Đang tải dữ liệu...
                                </td>
                            </tr>
                        ) : users.length === 0 ? (
                            <tr>
                                <td colSpan="8" className="users-empty">
                                    Chưa có người dùng nào
                                </td>
                            </tr>
                        ) : (
                            users.map(user => (
                                <tr key={user.id}>
                                    <td>#{user.id}</td>

                                    <td>
                                        <div className="user-info">
                                            <strong>{user.full_name}</strong>
                                            <small>{user.email}</small>
                                        </div>
                                    </td>

                                    <td>
                                        <span className={`user-role ${user.role}`}>
                                            {user.role === 'admin' ? 'Admin' : 'User'}
                                        </span>
                                    </td>

                                    <td>{user.total_reviews}</td>

                                    <td>{user.total_favorites}</td>

                                    <td>
                                        <span className={`user-status ${user.status}`}>
                                            {user.status === 'active'
                                                ? 'Hoạt động'
                                                : 'Đã khóa'}
                                        </span>
                                    </td>

                                    <td>{formatDate(user.created_at)}</td>

                                    <td>
                                        <div className="user-actions">

                                            {user.role !== 'admin' && (
                                                <>
                                                    <button
                                                        className="user-action-btn"
                                                        onClick={() => handleUpdate(
                                                            user,
                                                            {
                                                                status: user.status === 'active'
                                                                    ? 'locked'
                                                                    : 'active'
                                                            }
                                                        )}
                                                    >
                                                        {user.status === 'active'
                                                            ? 'Khóa'
                                                            : 'Mở khóa'}
                                                    </button>

                                                    <button
                                                        className="user-action-btn"
                                                        onClick={() => handleUpdate(
                                                            user,
                                                            {
                                                                role: 'admin'
                                                            }
                                                        )}
                                                    >
                                                        Cấp Admin
                                                    </button>

                                                    <button
                                                        className="user-delete-btn"
                                                        onClick={() => handleDelete(user)}
                                                    >
                                                        Xóa
                                                    </button>
                                                </>
                                            )}

                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <div className="users-footer">
                Hiển thị {users.length} tài khoản
            </div>

        </div>
    );
}

export default UsersPage;
