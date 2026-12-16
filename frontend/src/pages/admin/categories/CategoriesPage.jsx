
import { useEffect, useState } from 'react'
import './CategoriesPage.css'
import API from '../../../config/api'



function CategoriesPage() {
    const [categories, setCategories] = useState([])
    const [categoryName, setCategoryName] = useState('')
    const [categoryDescription, setCategoryDescription] = useState('')
    const [editingCategory, setEditingCategory] = useState(null)
    const [loading, setLoading] = useState(false)
    const [message, setMessage] = useState('')
    const [error, setError] = useState('')

    // Lấy danh sách danh mục
    const fetchCategories = async () => {
        try {
            setLoading(true)

            const response = await fetch(`${API}/categories.php`)
            const result = await response.json()

            if (!result.success) {
                throw new Error(result.message || 'Không thể tải danh mục')
            }

            setCategories(result.data || [])
        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchCategories()
    }, [])

    // Thêm hoặc cập nhật danh mục
    const handleSubmit = async (e) => {
        e.preventDefault()

        setMessage('')
        setError('')

        if (!categoryName.trim()) {
            setError('Vui lòng nhập tên danh mục')
            return
        }

        try {
            setLoading(true)

           
            const response = await fetch(`${API}/categories.php`, {
                method: editingCategory ? 'PUT' : 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name: categoryName.trim(),
                    description: categoryDescription.trim(),
                    ...(editingCategory && {
                        id: editingCategory.id
                    })
                })
            })


            const result = await response.json()

            if (!result.success) {
                throw new Error(result.message || 'Không thể lưu danh mục')
            }

            setMessage(editingCategory
                ? 'Cập nhật danh mục thành công!'
                : 'Thêm danh mục thành công!'
            )

            resetForm()
            fetchCategories()

        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    // Đưa dữ liệu lên form để sửa
    const handleEdit = (category) => {
        setEditingCategory(category)
        setCategoryName(category.name)
        setCategoryDescription(category.description || '')
        setMessage('')
        setError('')
    }

    // Xóa danh mục
    const handleDelete = async (id) => {
        const confirmed = window.confirm(
            'Bạn có chắc chắn muốn xóa danh mục này không?'
        )

        if (!confirmed) return

        setMessage('')
        setError('')

        try {
            setLoading(true)

            const response = await fetch(`${API}/categories.php`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ id })
            })

            const result = await response.json()

            if (!result.success) {
                throw new Error(result.message || 'Không thể xóa danh mục')
            }

            setMessage('Xóa danh mục thành công!')
            fetchCategories()

        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    const resetForm = () => {
        setCategoryName('')
        setCategoryDescription('')
        setEditingCategory(null)
    }

    return (
        <div className="categories-page">

            <div className="categories-page-heading">
                <div>
                    <h2>Quản lý danh mục</h2>
                    <p>Thêm, chỉnh sửa và quản lý các danh mục món ăn.</p>
                </div>

                <div className="categories-total">
                    <span>Tổng danh mục</span>
                    <strong>{categories.length}</strong>
                </div>
            </div>

            {message && <div className="categories-message success">{message}</div>}
            {error && <div className="categories-message error">{error}</div>}

            <div className="categories-content">

                <form className="category-form" onSubmit={handleSubmit}>
                    <h3>{editingCategory ? 'Cập nhật danh mục' : 'Thêm danh mục mới'}</h3>

                    <label>Tên danh mục</label>
                    <input
                        type="text"
                        value={categoryName}
                        onChange={(e) => setCategoryName(e.target.value)}
                        placeholder="Ví dụ: Món nước, Món nướng..."
                    />

                    <label>Mô tả</label>
                    <textarea
                        value={categoryDescription}
                        onChange={(e) => setCategoryDescription(e.target.value)}
                        placeholder="Nhập mô tả danh mục..."
                        rows="4"
                    />

                    <div className="category-form-actions">
                        <button type="submit" disabled={loading}>
                            {loading ? 'Đang xử lý...' : editingCategory ? 'Cập nhật' : 'Thêm danh mục'}
                        </button>

                        {editingCategory && (
                            <button type="button" onClick={resetForm}>
                                Hủy
                            </button>
                        )}
                    </div>
                </form>

                <div className="category-list">
                    <h3>Danh sách danh mục</h3>

                    {loading && categories.length === 0 ? (
                        <p>Đang tải dữ liệu...</p>
                    ) : categories.length === 0 ? (
                        <p>Chưa có danh mục nào.</p>
                    ) : (
                        <div className="category-table-wrapper">
                            <table>
                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>Tên danh mục</th>
                                        <th>Slug</th>
                                        <th>Mô tả</th>
                                        <th>Thao tác</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {categories.map((category) => (
                                        <tr key={category.id}>
                                            <td>{category.id}</td>
                                            <td>{category.name}</td>
                                            <td>{category.slug}</td>
                                            <td>{category.description || 'Chưa có mô tả'}</td>
                                            <td>
                                                <div className="category-actions">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleEdit(category)}
                                                    >
                                                        Sửa
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(category.id)}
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
        </div>
    )
}

export default CategoriesPage
