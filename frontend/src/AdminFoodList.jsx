
import { useEffect, useState } from 'react';
import './AdminFoodList.css';
import API_BASE_URL from './config/api';

const API = API_BASE_URL;
const IMAGE_BASE = API_BASE_URL.replace(/\/api\/?$/, '') + '/uploads/foods/';

function formatPrice(price) {
  if (price === null || price === undefined || price === '') {
    return 'Chưa cập nhật';
  }

  return Number(price).toLocaleString('vi-VN') + ' đ';
}

function getStatus(status) {
  const statuses = {
    published: 'Đã xuất bản',
    draft: 'Bản nháp',
    hidden: 'Đã ẩn',
  };

  return statuses[status] || status;
}

function AdminFoodList() {
  const [foods, setFoods] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [categories, setCategories] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [editingFood, setEditingFood] = useState(null);

  // Lấy danh sách món ăn
  async function fetchFoods() {
    try {
      setLoading(true);
      setError('');

      const response = await fetch(`${API}/admin-foods.php`, {
        method: 'GET',
        credentials: 'include',
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Không thể tải danh sách món ăn!'
        );
      }

      setFoods(result.data || []);
    } catch (err) {
      setError(err.message || 'Có lỗi khi tải danh sách món ăn!');
    } finally {
      setLoading(false);
    }
  }

  // Lấy tỉnh thành và danh mục
  async function fetchOptions() {
    try {
      const [provinceRes, categoryRes] = await Promise.all([
        fetch(`${API}/provinces.php`, {
          credentials: 'include',
        }),
        fetch(`${API}/categories.php`, {
          credentials: 'include',
        }),
      ]);

      const provinceData = await provinceRes.json();
      const categoryData = await categoryRes.json();

      if (
        !provinceRes.ok ||
        !categoryRes.ok ||
        !provinceData.success ||
        !categoryData.success
      ) {
        throw new Error(
          'Không thể tải tỉnh thành hoặc danh mục!'
        );
      }

      setProvinces(provinceData.data || []);
      setCategories(categoryData.data || []);
    } catch (err) {
      setError(err.message || 'Không thể tải dữ liệu lựa chọn!');
    }
  }

  useEffect(() => {
    fetchFoods();
    fetchOptions();
  }, []);

  // Mở form chỉnh sửa
  function handleEdit(food) {
    setEditingFood(food);
    setMessage('');
    setError('');
  }

  // Đóng form chỉnh sửa
  function closeEdit() {
    if (saving) return;
    setEditingFood(null);
  }

  // Cập nhật món ăn qua admin-foods.php
  async function handleUpdate(e) {
    e.preventDefault();

    if (!editingFood) return;

    const form = e.currentTarget;
    const formData = new FormData(form);

    formData.append('id', editingFood.id);
    formData.append('_method', 'PUT');

    const minPrice = formData.get('price_min');
    const maxPrice = formData.get('price_max');

    if (
      minPrice &&
      maxPrice &&
      Number(minPrice) > Number(maxPrice)
    ) {
      setError('Giá thấp nhất không được lớn hơn giá cao nhất.');
      return;
    }

    const image = formData.get('image');

    if (image && image.size > 5 * 1024 * 1024) {
      setError('Ảnh không được vượt quá 5MB.');
      return;
    }

    ['province_id', 'category_id', 'price_min', 'price_max'].forEach(
      (field) => {
        if (!formData.get(field)) {
          formData.delete(field);
        }
      }
    );

    if (!image || image.size === 0) {
      formData.delete('image');
    }

    try {
      setSaving(true);
      setError('');
      setMessage('');

      const response = await fetch(`${API}/admin-foods.php`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Cập nhật món ăn thất bại!'
        );
      }

      setMessage(result.message || 'Cập nhật món ăn thành công!');
      setEditingFood(null);

      await fetchFoods();
    } catch (err) {
      setError(err.message || 'Có lỗi khi cập nhật món ăn!');
    } finally {
      setSaving(false);
    }
  }

  // Xóa món ăn qua admin-foods.php
  async function handleDelete(food) {
    const confirmed = window.confirm(
      `Bạn có chắc chắn muốn xóa món "${food.name}" không?\n\nThao tác này không thể hoàn tác.`
    );

    if (!confirmed) return;

    try {
      setDeletingId(food.id);
      setError('');
      setMessage('');

      const response = await fetch(`${API}/admin-foods.php`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: food.id,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Xóa món ăn thất bại!'
        );
      }

      setMessage(result.message || 'Xóa món ăn thành công!');

      if (editingFood?.id === food.id) {
        setEditingFood(null);
      }

      await fetchFoods();
    } catch (err) {
      setError(err.message || 'Có lỗi khi xóa món ăn!');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="admin-food-list">

      <div className="admin-food-list-heading">
        <div>
          <h2>Danh sách món ăn</h2>
          <p>Quản lý các món ăn hiện có trong hệ thống FoodTrip</p>
        </div>

        <button
          type="button"
          className="admin-refresh-btn"
          onClick={fetchFoods}
          disabled={loading}
        >
          ↻ Làm mới
        </button>
      </div>

      {message && (
        <div className="admin-list-message">
          {message}
        </div>
      )}

      {error && (
        <div className="admin-list-error">
          {error}
        </div>
      )}

      <div className="admin-food-total">
        Tổng số món ăn: <strong>{foods.length}</strong>
      </div>

      {loading ? (
        <p className="admin-food-message">
          Đang tải danh sách món ăn...
        </p>
      ) : foods.length === 0 && !error ? (
        <div className="admin-food-empty">
          <span>🍜</span>
          <h3>Chưa có món ăn nào</h3>
          <p>Hãy thêm món ăn mới để hiển thị tại đây.</p>
        </div>
      ) : !error ? (
        <div className="admin-food-table-wrapper">
          <table className="admin-food-table">
            <thead>
              <tr>
                <th>Món ăn</th>
                <th>Tỉnh / Thành phố</th>
                <th>Danh mục</th>
                <th>Giá</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>

            <tbody>
              {foods.map((food) => (
                <tr key={food.id}>
                  <td>
                    <div className="admin-food-info">
                      {food.image && (
                        <img
                          src={IMAGE_BASE + food.image}
                          alt={food.name}
                          className="admin-food-image"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      )}

                      <div>
                        <strong>{food.name}</strong>
                        <small>ID: {food.id}</small>
                      </div>
                    </div>
                  </td>

                  <td>{food.province_name || 'Chưa phân loại'}</td>

                  <td>{food.category_name || 'Chưa phân loại'}</td>

                  <td>
                    <div className="admin-food-price">
                      <span>{formatPrice(food.price_min)}</span>
                      <span>{formatPrice(food.price_max)}</span>
                    </div>
                  </td>

                  <td>
                    <span className={`admin-food-status ${food.status}`}>
                      {getStatus(food.status)}
                    </span>
                  </td>

                  <td>
                    <div className="admin-food-actions">
                      <button
                        type="button"
                        className="admin-edit-btn"
                        onClick={() => handleEdit(food)}
                      >
                        ✎ Sửa
                      </button>

                      <button
                        type="button"
                        className="admin-delete-btn"
                        onClick={() => handleDelete(food)}
                        disabled={deletingId === food.id}
                      >
                        {deletingId === food.id
                          ? 'Đang xóa...'
                          : '🗑 Xóa'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {/* Form chỉnh sửa món ăn */}
      {editingFood && (
        <div className="admin-edit-overlay">
          <div className="admin-edit-modal">

            <div className="admin-edit-heading">
              <div>
                <h2>Chỉnh sửa món ăn</h2>
                <p>Cập nhật thông tin món ăn trong FoodTrip</p>
              </div>

              <button
                type="button"
                className="admin-edit-close"
                onClick={closeEdit}
                disabled={saving}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleUpdate}>

              <div className="admin-edit-field">
                <label>Tên món ăn *</label>
                <input
                  type="text"
                  name="name"
                  defaultValue={editingFood.name || ''}
                  required
                />
              </div>

              <div className="admin-edit-field">
                <label>Mô tả món ăn</label>
                <textarea
                  name="description"
                  rows="3"
                  defaultValue={editingFood.description || ''}
                />
              </div>

              <div className="admin-edit-field">
                <label>Nguyên liệu</label>
                <textarea
                  name="ingredients"
                  rows="3"
                  defaultValue={editingFood.ingredients || ''}
                />
              </div>

              <div className="admin-edit-grid">
                <div className="admin-edit-field">
                  <label>Tỉnh / Thành phố</label>
                  <select
                    name="province_id"
                    defaultValue={editingFood.province_id || ''}
                  >
                    <option value="">-- Chọn tỉnh thành --</option>

                    {provinces.map((province) => (
                      <option key={province.id} value={province.id}>
                        {province.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-edit-field">
                  <label>Danh mục</label>
                  <select
                    name="category_id"
                    defaultValue={editingFood.category_id || ''}
                  >
                    <option value="">-- Chọn danh mục --</option>

                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-edit-field">
                  <label>Giá thấp nhất (VNĐ)</label>
                  <input
                    type="number"
                    name="price_min"
                    min="0"
                    defaultValue={editingFood.price_min ?? ''}
                  />
                </div>

                <div className="admin-edit-field">
                  <label>Giá cao nhất (VNĐ)</label>
                  <input
                    type="number"
                    name="price_max"
                    min="0"
                    defaultValue={editingFood.price_max ?? ''}
                  />
                </div>
              </div>

              {editingFood.image && (
                <div className="admin-edit-field">
                  <label>Ảnh hiện tại</label>
                  <img
                    src={IMAGE_BASE + editingFood.image}
                    alt={editingFood.name}
                    className="admin-edit-current-image"
                  />
                </div>
              )}

              <div className="admin-edit-field">
                <label>Thay hình ảnh mới</label>
                <input
                  type="file"
                  name="image"
                  accept="image/jpeg,image/png,image/webp"
                />
                <small>
                  Không chọn ảnh mới nếu muốn giữ ảnh hiện tại.
                  Tối đa 5MB.
                </small>
              </div>

              <div className="admin-edit-actions">
                <button
                  type="button"
                  className="admin-edit-cancel"
                  onClick={closeEdit}
                  disabled={saving}
                >
                  Hủy
                </button>

                <button
                  type="submit"
                  className="admin-edit-save"
                  disabled={saving}
                >
                  {saving ? 'Đang cập nhật...' : 'Lưu thay đổi'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </section>
  );
}

export default AdminFoodList;
