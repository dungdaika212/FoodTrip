
import { useEffect, useState } from 'react'
import AdminFoodList from '../../../AdminFoodList'
import '../../../AdminPage.css'
import API from '../../../config/api'



function AdminFoodsPage() {
    const [provinces, setProvinces] = useState([])
    const [categories, setCategories] = useState([])

    const [loading, setLoading] = useState(false)
    const [loadingOptions, setLoadingOptions] = useState(true)

    const [message, setMessage] = useState('')
    const [error, setError] = useState('')

    // Tải tỉnh thành và danh mục phục vụ form món ăn
    async function loadOptions() {
        try {
            setLoadingOptions(true)
            setError('')

            const [provinceRes, categoryRes] = await Promise.all([
                fetch(`${API}/provinces.php`),
                fetch(`${API}/categories.php`)
            ])

            const provinceData = await provinceRes.json()
            const categoryData = await categoryRes.json()

            if (!provinceRes.ok || !provinceData.success) {
                throw new Error('Không thể tải danh sách tỉnh thành.')
            }

            if (!categoryRes.ok || !categoryData.success) {
                throw new Error('Không thể tải danh sách danh mục.')
            }

            setProvinces(provinceData.data || [])
            setCategories(categoryData.data || [])

        } catch (err) {
            setError(err.message || 'Không thể tải dữ liệu form.')
        } finally {
            setLoadingOptions(false)
        }
    }

    useEffect(() => {
        loadOptions()
    }, [])

    // Thêm món ăn
    async function handleSubmit(e) {
        e.preventDefault()

        setLoading(true)
        setMessage('')
        setError('')

        const form = e.currentTarget
        const formData = new FormData(form)

        const minPrice = formData.get('price_min')
        const maxPrice = formData.get('price_max')

        // Kiểm tra khoảng giá
        if (
            minPrice &&
            maxPrice &&
            Number(minPrice) > Number(maxPrice)
        ) {
            setError('Giá thấp nhất không được lớn hơn giá cao nhất.')
            setLoading(false)
            return
        }

        // Kiểm tra ảnh
        const image = formData.get('image')

        if (image && image.size > 5 * 1024 * 1024) {
            setError('Ảnh không được vượt quá 5MB.')
            setLoading(false)
            return
        }

        // Xóa các trường không có dữ liệu
        ;['province_id', 'category_id', 'price_min', 'price_max'].forEach(
            (field) => {
                if (!formData.get(field)) {
                    formData.delete(field)
                }
            }
        )

        // Không gửi file rỗng
        if (!image || image.size === 0) {
            formData.delete('image')
        }

        try {
            // Gọi API admin-foods.php với phương thức POST
            const response = await fetch(`${API}/admin-foods.php`, {
                method: 'POST',
                credentials: 'include',
                body: formData
            })

            const result = await response.json()

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || 'Thêm món ăn thất bại.'
                )
            }

            setMessage(result.message || 'Thêm món ăn thành công!')

            // Reset form sau khi thêm thành công
            form.reset()

        } catch (err) {
            setError(err.message || 'Đã xảy ra lỗi khi thêm món ăn.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="admin-container">
            <div className="admin-wrapper">

                <div className="admin-heading">
                    <h1>Quản lý món ăn</h1>
                    <p>
                        Thêm, chỉnh sửa và quản lý các món ăn trên FoodTrip.
                    </p>
                </div>

                {message && (
                    <div className="admin-message">
                        {message}
                    </div>
                )}

                {error && (
                    <div className="admin-error">
                        {error}
                    </div>
                )}

                <div className="admin-section-heading">
                    <h2>Thêm món ăn mới</h2>
                    <p>
                        Điền thông tin để thêm món ăn vào hệ thống.
                    </p>
                </div>

                <form className="admin-form" onSubmit={handleSubmit}>

                    <div className="admin-field">
                        <label htmlFor="food-name">
                            Tên món ăn *
                        </label>

                        <input
                            id="food-name"
                            type="text"
                            name="name"
                            placeholder="Ví dụ: Mì Quảng"
                            required
                        />
                    </div>

                    <div className="admin-field">
                        <label htmlFor="food-description">
                            Mô tả món ăn
                        </label>

                        <textarea
                            id="food-description"
                            name="description"
                            placeholder="Giới thiệu về món ăn..."
                            rows="4"
                        />
                    </div>

                    <div className="admin-field">
                        <label htmlFor="food-ingredients">
                            Nguyên liệu
                        </label>

                        <textarea
                            id="food-ingredients"
                            name="ingredients"
                            placeholder="Ví dụ: Mì, tôm, thịt heo, rau sống..."
                            rows="3"
                        />
                    </div>

                    <div className="admin-field">
                        <label htmlFor="food-province">
                            Tỉnh / Thành phố
                        </label>

                        <select
                            id="food-province"
                            name="province_id"
                            defaultValue=""
                            disabled={loadingOptions}
                        >
                            <option value="">
                                {loadingOptions
                                    ? 'Đang tải tỉnh thành...'
                                    : '-- Chọn tỉnh thành --'}
                            </option>

                            {provinces.map((province) => (
                                <option
                                    key={province.id}
                                    value={province.id}
                                >
                                    {province.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="admin-field">
                        <label htmlFor="food-category">
                            Danh mục
                        </label>

                        <select
                            id="food-category"
                            name="category_id"
                            defaultValue=""
                            disabled={loadingOptions}
                        >
                            <option value="">
                                -- Chọn danh mục --
                            </option>

                            {categories.map((category) => (
                                <option
                                    key={category.id}
                                    value={category.id}
                                >
                                    {category.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="admin-field">
                        <label htmlFor="food-price-min">
                            Giá thấp nhất (VNĐ)
                        </label>

                        <input
                            id="food-price-min"
                            type="number"
                            name="price_min"
                            min="0"
                            placeholder="Ví dụ: 30000"
                        />
                    </div>

                    <div className="admin-field">
                        <label htmlFor="food-price-max">
                            Giá cao nhất (VNĐ)
                        </label>

                        <input
                            id="food-price-max"
                            type="number"
                            name="price_max"
                            min="0"
                            placeholder="Ví dụ: 50000"
                        />
                    </div>

                    <div className="admin-field">
                        <label htmlFor="food-image">
                            Hình ảnh món ăn
                        </label>

                        <input
                            id="food-image"
                            type="file"
                            name="image"
                            accept="image/jpeg,image/png,image/webp"
                        />

                        <small>
                            Chỉ nhận JPG, PNG, WEBP. Tối đa 5MB.
                        </small>
                    </div>

                    <button
                        className="admin-submit"
                        type="submit"
                        disabled={loading || loadingOptions}
                    >
                        {loading ? 'Đang lưu món ăn...' : 'Thêm món ăn'}
                    </button>

                </form>

                <AdminFoodList />

            </div>
        </div>
    )
}

export default AdminFoodsPage
