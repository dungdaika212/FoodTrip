
import { useEffect, useState } from 'react'
import './RestaurantsPage.css'
import API_BASE_URL from '../../../config/api'

const API = API_BASE_URL
const IMAGE_BASE = API_BASE_URL.replace(/\/api\/?$/, '') + '/'

const initialForm = {
    name: '',
    province_id: '',
    address: '',
    phone: '',
    description: '',
    google_maps_url: '',
    latitude: '',
    longitude: '',
    image: null
}

function RestaurantsPage() {
    const [restaurants, setRestaurants] = useState([])
    const [provinces, setProvinces] = useState([])
    const [foods, setFoods] = useState([])

    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)

    const [message, setMessage] = useState('')
    const [error, setError] = useState('')

    const [form, setForm] = useState(initialForm)
    const [editingId, setEditingId] = useState(null)
    const [previewImage, setPreviewImage] = useState('')

    const [selectedFoodIds, setSelectedFoodIds] = useState([])
    const [foodSearch, setFoodSearch] = useState('')

    const fetchRestaurants = async () => {
        try {
            setLoading(true)

            const response = await fetch(`${API}/restaurants.php`)
            const result = await response.json()

            if (!result.success) {
                throw new Error(result.message || 'Không thể tải danh sách quán ăn')
            }

            setRestaurants(result.data || [])
        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    const fetchProvinces = async () => {
        try {
            const response = await fetch(`${API}/provinces.php`)
            const result = await response.json()

            if (!result.success) {
                throw new Error(result.message || 'Không thể tải tỉnh thành')
            }

            setProvinces(result.data || [])
        } catch (err) {
            setError(err.message)
        }
    }

    const fetchFoods = async () => {
        try {
            const response = await fetch(`${API}/foods.php`)
            const result = await response.json()

            if (!result.success) {
                throw new Error(result.message || 'Không thể tải danh sách món ăn')
            }

            setFoods(result.data || [])
        } catch (err) {
            setError(err.message)
        }
    }

    useEffect(() => {
        fetchRestaurants()
        fetchProvinces()
        fetchFoods()
    }, [])

    const handleChange = (e) => {
        const { name, value } = e.target

        setForm(prev => ({
            ...prev,
            [name]: value
        }))
    }

    const handleImageChange = (e) => {
        const file = e.target.files[0]

        if (!file) return

        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            setError('Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP!')
            e.target.value = ''
            return
        }

        if (file.size > 5 * 1024 * 1024) {
            setError('Ảnh không được vượt quá 5MB!')
            e.target.value = ''
            return
        }

        setError('')

        setForm(prev => ({
            ...prev,
            image: file
        }))

        setPreviewImage(URL.createObjectURL(file))
    }

    const toggleFood = (foodId) => {
        const id = Number(foodId)

        setSelectedFoodIds(prev =>
            prev.includes(id)
                ? prev.filter(item => item !== id)
                : [...prev, id]
        )
    }

    const resetForm = () => {
        setForm(initialForm)
        setEditingId(null)
        setPreviewImage('')
        setSelectedFoodIds([])
        setFoodSearch('')

        const fileInput = document.getElementById('restaurant-image')
        if (fileInput) fileInput.value = ''
    }

    const handleSubmit = async (e) => {
        e.preventDefault()

        setMessage('')
        setError('')

        if (!form.name.trim() || !form.address.trim()) {
            setError('Vui lòng nhập tên và địa chỉ quán ăn!')
            return
        }

        if (
            (form.latitude.trim() && !form.longitude.trim()) ||
            (!form.latitude.trim() && form.longitude.trim())
        ) {
            setError('Vui lòng nhập đầy đủ cả vĩ độ và kinh độ!')
            return
        }

        const formData = new FormData()

        Object.entries(form).forEach(([key, value]) => {
            if (value !== null && value !== '') {
                formData.append(key, value)
            }
        })

        // API PHP nhận food_ids dưới dạng JSON string
        formData.append('food_ids', JSON.stringify(selectedFoodIds))

        try {
            setSaving(true)

            if (editingId) {
                formData.append('id', editingId)
                formData.append('_method', 'PUT')
            }

            const response = await fetch(`${API}/restaurants.php`, {
                method: 'POST',
                body: formData
            })

            const result = await response.json()

            if (!result.success) {
                throw new Error(result.message || 'Không thể lưu quán ăn')
            }

            setMessage(
                editingId
                    ? 'Cập nhật quán ăn thành công!'
                    : 'Thêm quán ăn thành công!'
            )

            resetForm()
            await fetchRestaurants()
        } catch (err) {
            setError(err.message)
        } finally {
            setSaving(false)
        }
    }

    const handleEdit = (restaurant) => {
        setEditingId(restaurant.id)

        setForm({
            name: restaurant.name || '',
            province_id: restaurant.province_id || '',
            address: restaurant.address || '',
            phone: restaurant.phone || '',
            description: restaurant.description || '',
            google_maps_url: restaurant.google_maps_url || '',
            latitude: restaurant.latitude ?? '',
            longitude: restaurant.longitude ?? '',
            image: null
        })

        setSelectedFoodIds(
            (restaurant.foods || []).map(food => Number(food.id))
        )

        setPreviewImage(
            restaurant.image
                ? IMAGE_BASE + restaurant.image
                : ''
        )

        setFoodSearch('')
        setMessage('')
        setError('')

        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        })
    }

    const handleDelete = async (id) => {
        const confirmed = window.confirm(
            'Bạn có chắc chắn muốn xóa quán ăn này không?'
        )

        if (!confirmed) return

        setMessage('')
        setError('')

        try {
            const response = await fetch(`${API}/restaurants.php`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ id })
            })

            const result = await response.json()

            if (!result.success) {
                throw new Error(result.message || 'Không thể xóa quán ăn')
            }

            setMessage('Xóa quán ăn thành công!')
            await fetchRestaurants()

            if (Number(editingId) === Number(id)) {
                resetForm()
            }
        } catch (err) {
            setError(err.message)
        }
    }

    const filteredFoods = foods.filter(food =>
        (food.name || '').toLowerCase().includes(foodSearch.toLowerCase())
    )

    return (
        <div className="restaurants-page">

            <div className="restaurants-heading">
                <div>
                    <h2>Quản lý quán ăn</h2>
                    <p>Quản lý thông tin, vị trí và các món ăn được phục vụ tại quán.</p>
                </div>

                <div className="restaurants-total">
                    <span>Tổng quán ăn</span>
                    <strong>{restaurants.length}</strong>
                </div>
            </div>

            {message && (
                <div className="restaurant-message success">{message}</div>
            )}

            {error && (
                <div className="restaurant-message error">{error}</div>
            )}

            <form className="restaurant-form" onSubmit={handleSubmit}>
                <h3>{editingId ? 'Cập nhật quán ăn' : 'Thêm quán ăn mới'}</h3>

                <div className="restaurant-form-grid">

                    <div className="restaurant-field">
                        <label>Tên quán ăn *</label>
                        <input
                            type="text"
                            name="name"
                            value={form.name}
                            onChange={handleChange}
                            placeholder="Nhập tên quán ăn"
                        />
                    </div>

                    <div className="restaurant-field">
                        <label>Tỉnh thành</label>
                        <select
                            name="province_id"
                            value={form.province_id}
                            onChange={handleChange}
                        >
                            <option value="">Chọn tỉnh thành</option>
                            {provinces.map(province => (
                                <option key={province.id} value={province.id}>
                                    {province.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="restaurant-field">
                        <label>Địa chỉ *</label>
                        <input
                            type="text"
                            name="address"
                            value={form.address}
                            onChange={handleChange}
                            placeholder="Nhập địa chỉ quán"
                        />
                    </div>

                    <div className="restaurant-field">
                        <label>Số điện thoại</label>
                        <input
                            type="text"
                            name="phone"
                            value={form.phone}
                            onChange={handleChange}
                            placeholder="Nhập số điện thoại"
                        />
                    </div>

                    <div className="restaurant-field">
                        <label>Vĩ độ (Latitude)</label>
                        <input
                            type="number"
                            step="any"
                            name="latitude"
                            value={form.latitude}
                            onChange={handleChange}
                            placeholder="Ví dụ: 16.056563"
                        />
                    </div>

                    <div className="restaurant-field">
                        <label>Kinh độ (Longitude)</label>
                        <input
                            type="number"
                            step="any"
                            name="longitude"
                            value={form.longitude}
                            onChange={handleChange}
                            placeholder="Ví dụ: 108.208467"
                        />
                    </div>

                    <div className="restaurant-field full-width">
                        <label>Google Maps URL</label>
                        <input
                            type="url"
                            name="google_maps_url"
                            value={form.google_maps_url}
                            onChange={handleChange}
                            placeholder="https://maps.google.com/..."
                        />
                        <small className="restaurant-hint">
                            Có thể dán đường dẫn chia sẻ vị trí từ Google Maps.
                        </small>
                    </div>

                    <div className="restaurant-field full-width">
                        <label>Mô tả quán ăn</label>
                        <textarea
                            name="description"
                            value={form.description}
                            onChange={handleChange}
                            rows="4"
                            placeholder="Giới thiệu về quán..."
                        />
                    </div>

                    <div className="restaurant-field full-width">
                        <label>Ảnh quán ăn</label>
                        <input
                            id="restaurant-image"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleImageChange}
                        />

                        <small className="restaurant-hint">
                            JPG, PNG hoặc WEBP. Dung lượng tối đa 5MB.
                        </small>

                        {previewImage && (
                            <img
                                className="restaurant-preview"
                                src={previewImage}
                                alt="Ảnh quán ăn"
                            />
                        )}
                    </div>

                    <div className="restaurant-field full-width">
                        <div className="restaurant-food-heading">
                            <div>
                                <label>Món ăn quán đang phục vụ</label>
                                <small className="restaurant-hint">
                                    Chọn những món ăn có trong thực đơn của quán.
                                </small>
                            </div>

                            <span className="restaurant-selected-count">
                                Đã chọn {selectedFoodIds.length} món
                            </span>
                        </div>

                        <input
                            type="text"
                            value={foodSearch}
                            onChange={(e) => setFoodSearch(e.target.value)}
                            placeholder="Tìm kiếm món ăn..."
                        />

                        <div className="restaurant-food-list">
                            {filteredFoods.length === 0 ? (
                                <p className="restaurant-food-empty">
                                    Không tìm thấy món ăn phù hợp.
                                </p>
                            ) : (
                                filteredFoods.map(food => (
                                    <label
                                        className="restaurant-food-option"
                                        key={food.id}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={selectedFoodIds.includes(Number(food.id))}
                                            onChange={() => toggleFood(food.id)}
                                        />

                                        <span>{food.name}</span>
                                    </label>
                                ))
                            )}
                        </div>

                        {selectedFoodIds.length > 0 && (
                            <div className="restaurant-selected-foods">
                                {foods
                                    .filter(food => selectedFoodIds.includes(Number(food.id)))
                                    .map(food => (
                                        <span key={food.id}>
                                            {food.name}
                                            <button
                                                type="button"
                                                onClick={() => toggleFood(food.id)}
                                                aria-label={`Bỏ chọn ${food.name}`}
                                            >
                                                ×
                                            </button>
                                        </span>
                                    ))}
                            </div>
                        )}
                    </div>

                </div>

                <div className="restaurant-form-actions">
                    <button type="submit" disabled={saving}>
                        {saving
                            ? 'Đang lưu...'
                            : editingId
                                ? 'Cập nhật quán ăn'
                                : 'Thêm quán ăn'
                        }
                    </button>

                    {editingId && (
                        <button
                            type="button"
                            className="restaurant-cancel"
                            onClick={resetForm}
                        >
                            Hủy chỉnh sửa
                        </button>
                    )}
                </div>
            </form>

            <div className="restaurants-list">
                <h3>Danh sách quán ăn</h3>

                {loading ? (
                    <p>Đang tải dữ liệu...</p>
                ) : restaurants.length === 0 ? (
                    <p>Chưa có quán ăn nào.</p>
                ) : (
                    <div className="restaurants-table-wrapper">
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Hình ảnh</th>
                                    <th>Tên quán</th>
                                    <th>Tỉnh thành</th>
                                    <th>Địa chỉ</th>
                                    <th>Món phục vụ</th>
                                    <th>Vị trí bản đồ</th>
                                    <th>Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {restaurants.map(restaurant => (
                                    <tr key={restaurant.id}>
                                        <td>{restaurant.id}</td>

                                        <td>
                                            {restaurant.image ? (
                                                <img
                                                    className="restaurant-table-image"
                                                    src={IMAGE_BASE + restaurant.image}
                                                    alt={restaurant.name}
                                                />
                                            ) : (
                                                <span>Chưa có ảnh</span>
                                            )}
                                        </td>

                                        <td className="restaurant-name">
                                            {restaurant.name}
                                        </td>

                                        <td>{restaurant.province_name || 'Chưa chọn'}</td>

                                        <td>{restaurant.address}</td>

                                        <td>
                                            <div className="restaurant-table-foods">
                                                {(restaurant.foods || []).length > 0
                                                    ? restaurant.foods.map(food => (
                                                        <span key={food.id}>{food.name}</span>
                                                    ))
                                                    : 'Chưa liên kết món'
                                                }
                                            </div>
                                        </td>

                                        <td>
                                            {restaurant.latitude != null &&
                                            restaurant.longitude != null
                                                ? <span className="restaurant-location-status">Đã có tọa độ</span>
                                                : <span className="restaurant-no-location">Chưa có tọa độ</span>
                                            }
                                        </td>

                                        <td>
                                            <div className="restaurant-actions">
                                                <button
                                                    type="button"
                                                    onClick={() => handleEdit(restaurant)}
                                                >
                                                    Sửa
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(restaurant.id)}
                                                >
                                                    Xóa
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

        </div>
    )
}

export default RestaurantsPage
