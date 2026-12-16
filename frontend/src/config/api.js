
const API_BASE_URL = (
    import.meta.env.VITE_API_BASE_URL ||
    'http://localhost/FoodTrip/backend/api'
).replace(/\/+$/, '')

export default API_BASE_URL
