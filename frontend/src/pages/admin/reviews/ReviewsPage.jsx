
import { useEffect, useState } from 'react';
import './ReviewsPage.css';
import API_BASE_URL from '../../../config/api'

const API = `${API_BASE_URL}/reviews.php`;

function ReviewsPage() {
    const [reviews, setReviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [keyword, setKeyword] = useState('');
    const [rating, setRating] = useState('');
    const [deletingId, setDeletingId] = useState(null);

    const fetchReviews = async () => {
        try {
            setLoading(true);

            const params = new URLSearchParams();

            if (keyword.trim()) {
                params.append('keyword', keyword.trim());
            }

            if (rating) {
                params.append('rating', rating);
            }

            const response = await fetch(`${API}?${params.toString()}`);
            const result = await response.json();

            if (result.success) {
                setReviews(result.data || []);
            } else {
                alert(result.message || 'Không thể tải đánh giá!');
            }
        } catch (error) {
            console.error(error);
            alert('Lỗi kết nối API đánh giá!');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReviews();
    }, [keyword, rating]);

    const handleDelete = async (id) => {
        const confirmed = window.confirm(
            'Bạn có chắc chắn muốn xóa đánh giá này không?'
        );

        if (!confirmed) return;

        try {
            setDeletingId(id);

            const response = await fetch(API, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ id })
            });

            const result = await response.json();

            if (result.success) {
                alert('Đã xóa đánh giá thành công!');
                fetchReviews();
            } else {
                alert(result.message || 'Không thể xóa đánh giá!');
            }
        } catch (error) {
            console.error(error);
            alert('Lỗi khi xóa đánh giá!');
        } finally {
            setDeletingId(null);
        }
    };

    const formatDate = (date) => {
        if (!date) return '—';

        return new Date(date).toLocaleString('vi-VN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const renderStars = (value) => {
        return (
            <span className="review-stars">
                {'★'.repeat(Number(value) || 0)}
                <span className="review-empty-stars">
                    {'★'.repeat(5 - (Number(value) || 0))}
                </span>
            </span>
        );
    };

    return (
        <div className="reviews-page">

            <div className="reviews-page-heading">
                <div>
                    <h1>Quản lý đánh giá</h1>
                    <p>Theo dõi và quản lý đánh giá từ người dùng</p>
                </div>

                <button
                    className="reviews-refresh-btn"
                    onClick={fetchReviews}
                >
                    ↻ Làm mới
                </button>
            </div>

            <div className="reviews-stats">
                <div className="reviews-stat-card">
                    <span>Tổng đánh giá</span>
                    <strong>{reviews.length}</strong>
                </div>

                <div className="reviews-stat-card">
                    <span>Đánh giá 5 sao</span>
                    <strong>
                        {reviews.filter(item => Number(item.rating) === 5).length}
                    </strong>
                </div>

                <div className="reviews-stat-card">
                    <span>Đánh giá 1–2 sao</span>
                    <strong>
                        {reviews.filter(item => Number(item.rating) <= 2).length}
                    </strong>
                </div>
            </div>

            <div className="reviews-filter">
                <input
                    type="text"
                    placeholder="Tìm tên người dùng, món ăn hoặc nội dung..."
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                />

                <select
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                >
                    <option value="">Tất cả số sao</option>
                    <option value="5">5 sao</option>
                    <option value="4">4 sao</option>
                    <option value="3">3 sao</option>
                    <option value="2">2 sao</option>
                    <option value="1">1 sao</option>
                </select>
            </div>

            <div className="reviews-table-container">
                <table className="reviews-table">
                    <thead>
                        <tr>
                            <th>Người đánh giá</th>
                            <th>Món ăn</th>
                            <th>Đánh giá</th>
                            <th>Nội dung</th>
                            <th>Thời gian</th>
                            <th>Thao tác</th>
                        </tr>
                    </thead>

                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="6" className="reviews-empty">
                                    Đang tải dữ liệu...
                                </td>
                            </tr>
                        ) : reviews.length === 0 ? (
                            <tr>
                                <td colSpan="6" className="reviews-empty">
                                    Chưa có đánh giá nào
                                </td>
                            </tr>
                        ) : (
                            reviews.map((review) => (
                                <tr key={review.id}>
                                    <td>
                                        <div className="review-user">
                                            <strong>
                                                {review.user_name || 'Người dùng'}
                                            </strong>
                                            <small>
                                                {review.user_email || 'Chưa có email'}
                                            </small>
                                        </div>
                                    </td>

                                    <td>
                                        {review.food_name || 'Món ăn đã bị xóa'}
                                    </td>

                                    <td>
                                        <div className="review-rating">
                                            {renderStars(review.rating)}
                                            <span>{review.rating}/5</span>
                                        </div>
                                    </td>

                                    <td className="review-comment">
                                        {review.comment || 'Không có nội dung'}
                                    </td>

                                    <td>{formatDate(review.created_at)}</td>

                                    <td>
                                        <button
                                            className="review-delete-btn"
                                            onClick={() => handleDelete(review.id)}
                                            disabled={deletingId === review.id}
                                        >
                                            {deletingId === review.id
                                                ? 'Đang xóa...'
                                                : 'Xóa'}
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <div className="reviews-footer">
                Hiển thị {reviews.length} đánh giá
            </div>

        </div>
    );
}

export default ReviewsPage;
