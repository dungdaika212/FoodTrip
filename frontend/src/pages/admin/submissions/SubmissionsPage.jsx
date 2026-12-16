
import { useEffect, useState } from 'react';
import './SubmissionsPage.css';
import API_BASE_URL from '../../../config/api';

const API = API_BASE_URL;
const IMAGE_BASE = API_BASE_URL.replace(/\/api\/?$/, '') + '/uploads/submissions/';

function SubmissionsPage() {
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState('all');
    const [selectedSubmission, setSelectedSubmission] = useState(null);
    const [adminNote, setAdminNote] = useState('');
    const [message, setMessage] = useState('');

    const fetchSubmissions = async () => {
        try {
            setLoading(true);
            setMessage('');

            const response = await fetch(`${API}/submissions.php`, {
                credentials: 'include'
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                setMessage(result.message || 'Không thể tải danh sách đề cử!');
                return;
            }

            setSubmissions(result.data || []);
        } catch (error) {
            console.error(error);
            setMessage('Không thể kết nối đến máy chủ!');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSubmissions();
    }, []);

    const filteredSubmissions = submissions.filter(item => {
        if (filter === 'all') return true;
        return item.status === filter;
    });

    const updateStatus = async (id, status) => {
        const defaultNote = status === 'approved'
            ? 'Đề cử đã được duyệt.'
            : '';

        const note = status === 'rejected' ? adminNote : defaultNote;

        if (status === 'rejected' && !note.trim()) {
            alert('Vui lòng nhập lý do từ chối!');
            return;
        }

        const confirmMessage = status === 'approved'
            ? 'Bạn có chắc muốn duyệt đề cử này?'
            : 'Bạn có chắc muốn từ chối đề cử này?';

        if (!window.confirm(confirmMessage)) return;

        try {
            const response = await fetch(`${API}/submissions.php`, {
                method: 'PUT',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    id,
                    status,
                    admin_note: note
                })
            });

            const result = await response.json();

            if (result.success) {
                alert(result.message || 'Đã cập nhật đề cử!');
                setSelectedSubmission(null);
                setAdminNote('');
                await fetchSubmissions();
            } else {
                alert(result.message || 'Không thể cập nhật đề cử!');
            }
        } catch (error) {
            console.error(error);
            alert('Không thể kết nối đến máy chủ!');
        }
    };

    const deleteSubmission = async (id) => {
        if (!window.confirm('Bạn có chắc muốn xóa đề cử này?')) return;

        try {
            const response = await fetch(`${API}/submissions.php`, {
                method: 'DELETE',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ id })
            });

            const result = await response.json();

            if (result.success) {
                alert(result.message || 'Đã xóa đề cử!');
                setSelectedSubmission(null);
                await fetchSubmissions();
            } else {
                alert(result.message || 'Không thể xóa đề cử!');
            }
        } catch (error) {
            console.error(error);
            alert('Không thể xóa đề cử!');
        }
    };

    const counts = {
        all: submissions.length,
        pending: submissions.filter(item => item.status === 'pending').length,
        approved: submissions.filter(item => item.status === 'approved').length,
        rejected: submissions.filter(item => item.status === 'rejected').length
    };

    const statusLabel = {
        pending: 'Chờ duyệt',
        approved: 'Đã duyệt',
        rejected: 'Đã từ chối'
    };

    return (
        <div className="submissions-page">
            <div className="submissions-heading">
                <div>
                    <h1>Đề cử từ người dùng</h1>
                    <p>Quản lý và kiểm duyệt các đề xuất từ cộng đồng FoodTrip.</p>
                </div>

                <button
                    className="submission-refresh-btn"
                    onClick={fetchSubmissions}
                    disabled={loading}
                >
                    ↻ {loading ? 'Đang tải...' : 'Làm mới'}
                </button>
            </div>

            {message && (
                <div className="submission-message">
                    {message}
                </div>
            )}

            <div className="submission-stats">
                <div className="submission-stat-card">
                    <span>Tổng đề cử</span>
                    <strong>{counts.all}</strong>
                </div>
                <div className="submission-stat-card">
                    <span>Chờ duyệt</span>
                    <strong>{counts.pending}</strong>
                </div>
                <div className="submission-stat-card">
                    <span>Đã duyệt</span>
                    <strong>{counts.approved}</strong>
                </div>
                <div className="submission-stat-card">
                    <span>Đã từ chối</span>
                    <strong>{counts.rejected}</strong>
                </div>
            </div>

            <div className="submission-filter">
                {[
                    { key: 'all', label: 'Tất cả' },
                    { key: 'pending', label: 'Chờ duyệt' },
                    { key: 'approved', label: 'Đã duyệt' },
                    { key: 'rejected', label: 'Đã từ chối' }
                ].map(item => (
                    <button
                        key={item.key}
                        className={filter === item.key ? 'active' : ''}
                        onClick={() => setFilter(item.key)}
                    >
                        {item.label}
                        <span>{counts[item.key]}</span>
                    </button>
                ))}
            </div>

            <div className="submission-table-wrapper">
                <table className="submission-table">
                    <thead>
                        <tr>
                            <th>STT</th>
                            <th>Nội dung đề cử</th>
                            <th>Loại</th>
                            <th>Tỉnh thành</th>
                            <th>Ngày gửi</th>
                            <th>Trạng thái</th>
                            <th>Thao tác</th>
                        </tr>
                    </thead>

                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="7" className="submission-empty">
                                    Đang tải dữ liệu...
                                </td>
                            </tr>
                        ) : filteredSubmissions.length === 0 ? (
                            <tr>
                                <td colSpan="7" className="submission-empty">
                                    Chưa có đề cử nào.
                                </td>
                            </tr>
                        ) : (
                            filteredSubmissions.map((item, index) => (
                                <tr key={item.id}>
                                    <td>{index + 1}</td>
                                    <td>
                                        <strong>{item.name}</strong>
                                        <small>{item.description || 'Không có mô tả'}</small>
                                    </td>
                                    <td>
                                        {item.type === 'food' ? 'Món ăn' : 'Quán ăn'}
                                    </td>
                                    <td>{item.province_name || 'Chưa xác định'}</td>
                                    <td>
                                        {item.created_at
                                            ? new Date(item.created_at).toLocaleDateString('vi-VN')
                                            : '—'}
                                    </td>
                                    <td>
                                        <span className={`submission-status ${item.status}`}>
                                            {statusLabel[item.status] || item.status}
                                        </span>
                                    </td>
                                    <td>
                                        <div className="submission-actions">
                                            <button
                                                className="submission-view-btn"
                                                onClick={() => {
                                                    setSelectedSubmission(item);
                                                    setAdminNote(item.admin_note || '');
                                                }}
                                            >
                                                Chi tiết
                                            </button>

                                            {item.status === 'pending' && (
                                                <>
                                                    <button
                                                        className="submission-approve-btn"
                                                        onClick={() => updateStatus(item.id, 'approved')}
                                                    >
                                                        Duyệt
                                                    </button>
                                                    <button
                                                        className="submission-reject-btn"
                                                        onClick={() => {
                                                            setSelectedSubmission(item);
                                                            setAdminNote('');
                                                        }}
                                                    >
                                                        Từ chối
                                                    </button>
                                                </>
                                            )}

                                            <button
                                                className="submission-delete-btn"
                                                onClick={() => deleteSubmission(item.id)}
                                            >
                                                Xóa
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {selectedSubmission && (
                <div
                    className="submission-modal-overlay"
                    onClick={() => setSelectedSubmission(null)}
                >
                    <div
                        className="submission-modal"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="submission-modal-header">
                            <h2>Chi tiết đề cử</h2>
                            <button onClick={() => setSelectedSubmission(null)}>
                                ×
                            </button>
                        </div>

                        <div className="submission-modal-body">
                            {selectedSubmission.image && (
                                <img
                                    src={IMAGE_BASE + selectedSubmission.image}
                                    alt={selectedSubmission.name}
                                />
                            )}

                            <h3>{selectedSubmission.name}</h3>

                            <p>
                                <strong>Loại:</strong>{' '}
                                {selectedSubmission.type === 'food' ? 'Món ăn' : 'Quán ăn'}
                            </p>

                            <p>
                                <strong>Tỉnh thành:</strong>{' '}
                                {selectedSubmission.province_name || 'Chưa xác định'}
                            </p>

                            {selectedSubmission.category_name && (
                                <p>
                                    <strong>Danh mục:</strong>{' '}
                                    {selectedSubmission.category_name}
                                </p>
                            )}

                            <p>
                                <strong>Mô tả:</strong>{' '}
                                {selectedSubmission.description || 'Không có'}
                            </p>

                            {selectedSubmission.type === 'food' && (
                                <>
                                    <p>
                                        <strong>Nguyên liệu:</strong>{' '}
                                        {selectedSubmission.ingredients || 'Không có'}
                                    </p>
                                    <p>
                                        <strong>Giá tham khảo:</strong>{' '}
                                        {Number(selectedSubmission.price_min || 0).toLocaleString('vi-VN')}
                                        {' – '}
                                        {Number(selectedSubmission.price_max || 0).toLocaleString('vi-VN')}
                                        {' VNĐ'}
                                    </p>
                                </>
                            )}

                            {selectedSubmission.type === 'restaurant' && (
                                <>
                                    <p>
                                        <strong>Địa chỉ:</strong>{' '}
                                        {selectedSubmission.address || 'Không có'}
                                    </p>
                                    <p>
                                        <strong>Số điện thoại:</strong>{' '}
                                        {selectedSubmission.phone || 'Không có'}
                                    </p>
                                    {selectedSubmission.google_maps_url && (
                                        <p>
                                            <a
                                                href={selectedSubmission.google_maps_url}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                Xem trên Google Maps
                                            </a>
                                        </p>
                                    )}
                                </>
                            )}

                            <p>
                                <strong>Trạng thái:</strong>{' '}
                                {statusLabel[selectedSubmission.status] || selectedSubmission.status}
                            </p>

                            {selectedSubmission.status === 'pending' && (
                                <div className="submission-note">
                                    <label>Ghi chú quản trị viên</label>
                                    <textarea
                                        value={adminNote}
                                        onChange={e => setAdminNote(e.target.value)}
                                        placeholder="Nhập lý do nếu từ chối đề cử..."
                                    />
                                </div>
                            )}

                            {selectedSubmission.status === 'pending' && (
                                <div className="submission-modal-actions">
                                    <button
                                        className="submission-approve-btn"
                                        onClick={() => updateStatus(selectedSubmission.id, 'approved')}
                                    >
                                        Duyệt đề cử
                                    </button>
                                    <button
                                        className="submission-reject-btn"
                                        onClick={() => updateStatus(selectedSubmission.id, 'rejected')}
                                    >
                                        Từ chối
                                    </button>
                                </div>
                            )}

                            {selectedSubmission.admin_note && (
                                <p>
                                    <strong>Ghi chú:</strong>{' '}
                                    {selectedSubmission.admin_note}
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default SubmissionsPage;
    