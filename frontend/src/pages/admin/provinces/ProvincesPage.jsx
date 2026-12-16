
import { useEffect, useState } from 'react'
import './ProvincesPage.css'
import API from '../../../config/api'


function ProvincesPage() {
    const [provinces, setProvinces] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const fetchProvinces = async () => {
        try {
            setLoading(true)
            setError('')

            const response = await fetch(`${API}/provinces.php`)
            const result = await response.json()

            if (!result.success) {
                throw new Error(result.message || 'Không thể tải tỉnh thành')
            }

            setProvinces(result.data || [])
        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchProvinces()
    }, [])

    return (
        <div className="provinces-page">

            <div className="provinces-heading">
                <div>
                    <h2>Quản lý tỉnh thành</h2>
                    <p>Danh sách các tỉnh thành đang được sử dụng trên FoodTrip.</p>
                </div>

                <div className="provinces-total">
                    <span>Tổng tỉnh thành</span>
                    <strong>{provinces.length}</strong>
                </div>
            </div>

            {error && (
                <div className="provinces-error">
                    {error}
                </div>
            )}

            <div className="provinces-list">
                <div className="provinces-list-heading">
                    <h3>Danh sách tỉnh thành</h3>

                    <button
                        type="button"
                        onClick={fetchProvinces}
                        disabled={loading}
                    >
                        {loading ? 'Đang tải...' : '↻ Làm mới'}
                    </button>
                </div>

                {loading ? (
                    <p>Đang tải dữ liệu...</p>
                ) : provinces.length === 0 ? (
                    <p>Chưa có tỉnh thành nào.</p>
                ) : (
                    <div className="provinces-table-wrapper">
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Tên tỉnh thành</th>
                                    <th>Slug</th>
                                    <th>Mô tả</th>
                                </tr>
                            </thead>

                            <tbody>
                                {provinces.map((province) => (
                                    <tr key={province.id}>
                                        <td>{province.id}</td>
                                        <td className="province-name">
                                            {province.name}
                                        </td>
                                        <td>{province.slug}</td>
                                        <td>
                                            {province.description || 'Chưa có mô tả'}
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

export default ProvincesPage
