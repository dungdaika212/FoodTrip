
import { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
    MapContainer,
    TileLayer,
    Marker,
    Popup,
    useMap
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './MapFoodPage.css';
import API_BASE_URL from '../../config/api';

const API = `${API_BASE_URL}/foods.php`;
const IMAGE_BASE = API_BASE_URL.replace(/\/api\/?$/, '') + '/';

const REGIONS = ['Tất cả', 'Miền Bắc', 'Miền Trung', 'Miền Nam'];

// ========================================
// REGION
// ========================================

function getRegion(province = '') {
    const name = String(province).toLowerCase();

    const north = [
        'hà nội', 'hải phòng', 'quảng ninh', 'bắc ninh',
        'bắc giang', 'hải dương', 'hưng yên', 'thái bình',
        'nam định', 'ninh bình', 'hà nam', 'vĩnh phúc',
        'phú thọ', 'thái nguyên', 'bắc kạn', 'cao bằng',
        'lạng sơn', 'tuyên quang', 'hà giang', 'lào cai',
        'yên bái', 'lai châu', 'điện biên', 'sơn la', 'hòa bình'
    ];

    const central = [
        'thanh hóa', 'nghệ an', 'hà tĩnh', 'quảng bình',
        'quảng trị', 'thừa thiên huế', 'huế', 'đà nẵng',
        'quảng nam', 'quảng ngãi', 'bình định', 'gia lai',
        'phú yên', 'đắk lắk', 'đắk nông', 'khánh hòa',
        'ninh thuận', 'bình thuận', 'kon tum'
    ];

    const south = [
        'hồ chí minh', 'tp hcm', 'sài gòn', 'bình dương',
        'bình phước', 'đồng nai', 'tây ninh', 'bà rịa',
        'vũng tàu', 'long an', 'tiền giang', 'bến tre',
        'trà vinh', 'vĩnh long', 'đồng tháp', 'an giang',
        'kiên giang', 'cần thơ', 'hậu giang', 'sóc trăng',
        'bạc liêu', 'cà mau'
    ];

    if (north.some(item => name.includes(item))) return 'Miền Bắc';
    if (central.some(item => name.includes(item))) return 'Miền Trung';
    if (south.some(item => name.includes(item))) return 'Miền Nam';

    return '';
}

// Chuyển giá trị region từ database sang tên hiển thị.
function normalizeRegion(region, province) {
    const value = String(region || '').toLowerCase().trim();

    if (['north', 'northern', 'mien-bac', 'miền bắc'].includes(value)) {
        return 'Miền Bắc';
    }

    if (['central', 'middle', 'mien-trung', 'miền trung'].includes(value)) {
        return 'Miền Trung';
    }

    if (['south', 'southern', 'mien-nam', 'miền nam'].includes(value)) {
        return 'Miền Nam';
    }

    return getRegion(province);
}

// ========================================
// IMAGE
// ========================================

function getImageUrl(image) {
    if (!image) return '';

    if (image.startsWith('http://') || image.startsWith('https://')) {
        return image;
    }

    return IMAGE_BASE + image.replace(/^\/+/, '');
}

// ========================================
// COORDINATES
// ========================================

function getCoordinates(item) {
    const rawLat = item?.latitude ?? item?.lat;
    const rawLng = item?.longitude ?? item?.lng;

    if (
        rawLat === null ||
        rawLat === undefined ||
        rawLat === '' ||
        rawLng === null ||
        rawLng === undefined ||
        rawLng === ''
    ) {
        return null;
    }

    const lat = Number(rawLat);
    const lng = Number(rawLng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
    if (lat === 0 && lng === 0) return null;

    return [lat, lng];
}

// Món ăn được phép dùng tọa độ đại diện của tỉnh.
function getFoodCoordinates(food) {
    return (
        getCoordinates(food) ||
        getCoordinates({
            latitude: food.province_latitude,
            longitude: food.province_longitude
        })
    );
}

// Nhà hàng bắt buộc dùng tọa độ riêng của nhà hàng.
// Không dùng tọa độ tỉnh để giả làm vị trí quán.
function getLocationCoordinates(location) {
    if (location.type === 'food') {
        return getFoodCoordinates(location);
    }

    return getCoordinates(location);
}

// ========================================
// MARKER ICON
// ========================================

function createMarkerIcon(type, selected = false) {
    const isRestaurant = type === 'restaurant';

    return L.divIcon({
        className: 'food-map-marker-wrapper',
        html: `
            <div class="${isRestaurant ? 'restaurant-map-marker' : 'food-map-marker'} ${selected ? 'selected' : ''}">
                <span>${isRestaurant ? '⌂' : '●'}</span>
            </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -38]
    });
}

// ========================================
// MAP FOCUS
// ========================================

function MapFocus({ position, pendingPopupId, markerRefs }) {
    const map = useMap();

    useEffect(() => {
        if (!position) return;

        let cancelled = false;

        const openPopup = () => {
            if (cancelled || !pendingPopupId) return;

            const marker = markerRefs.current.get(pendingPopupId);

            if (marker) {
                marker.openPopup();
            }
        };

        const currentCenter = map.getCenter();
        const target = L.latLng(position[0], position[1]);

        const isAlreadyFocused =
            currentCenter.distanceTo(target) < 5 &&
            map.getZoom() >= 13;

        if (isAlreadyFocused) {
            openPopup();

            return () => {
                cancelled = true;
            };
        }

        const handleMoveEnd = () => {
            openPopup();
        };

        map.once('moveend', handleMoveEnd);

        map.flyTo(position, 14, {
            duration: 0.8
        });

        return () => {
            cancelled = true;
            map.off('moveend', handleMoveEnd);
        };
    }, [position, pendingPopupId, map, markerRefs]);

    return null;
}

// ========================================
// MAP FIT BOUNDS
// ========================================

function MapFitBounds({ locations, fitKey }) {
    const map = useMap();

    useEffect(() => {
        const positions = locations
            .map(item => item.position)
            .filter(Boolean);

        if (positions.length === 0) return;

        if (positions.length === 1) {
            map.flyTo(positions[0], 11, {
                duration: 0.8
            });
        } else {
            const bounds = L.latLngBounds(positions);

            map.flyToBounds(bounds, {
                padding: [45, 45],
                maxZoom: 8,
                duration: 0.8
            });
        }
    }, [fitKey, map]);

    return null;
}

// ========================================
// MAIN COMPONENT
// ========================================

function MapFoodPage() {
    const [foods, setFoods] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [keyword, setKeyword] = useState('');
    const [activeRegion, setActiveRegion] = useState('Tất cả');
    const [activeProvince, setActiveProvince] = useState('Tất cả');
    const [activeType, setActiveType] = useState('all');

    const [selectedLocation, setSelectedLocation] = useState(null);
    const [mapPosition, setMapPosition] = useState(null);
    const [pendingPopupId, setPendingPopupId] = useState(null);

    const markerRefs = useRef(new Map());

    // ========================================
    // FETCH FOODS
    // ========================================

    useEffect(() => {
        let mounted = true;

        async function fetchFoods() {
            try {
                setLoading(true);
                setError('');

                const response = await fetch(API);

                if (!response.ok) {
                    throw new Error('Không thể kết nối đến máy chủ.');
                }

                const result = await response.json();

                if (result.success === false) {
                    throw new Error(result.message || 'Không tải được dữ liệu.');
                }

                const data = Array.isArray(result.data) ? result.data : [];

                if (mounted) {
                    setFoods(data);
                }
            } catch (err) {
                if (mounted) {
                    setError(err.message || 'Đã xảy ra lỗi khi tải dữ liệu.');
                }
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        }

        fetchFoods();

        return () => {
            mounted = false;
        };
    }, []);

    // ========================================
    // NORMALIZE DATA
    // ========================================

    const normalizedFoods = useMemo(() => {
        return foods.map(food => {
            const province = food.province_name || food.province || '';
            const region = normalizeRegion(food.region, province);

            const restaurants = Array.isArray(food.restaurants)
                ? food.restaurants.map(restaurant => ({
                    ...restaurant,
                    image: getImageUrl(restaurant.image),
                    province: restaurant.province_name || restaurant.province || province,
                    region: normalizeRegion(
                        restaurant.region || food.region,
                        restaurant.province_name || restaurant.province || province
                    ),
                    province_latitude:
                        restaurant.province_latitude ?? food.province_latitude,
                    province_longitude:
                        restaurant.province_longitude ?? food.province_longitude
                }))
                : [];

            return {
                ...food,
                province,
                region,
                image: getImageUrl(food.image),
                restaurants
            };
        });
    }, [foods]);

    // ========================================
    // PROVINCES
    // ========================================

    const provinces = useMemo(() => {
        return [...new Set(
            normalizedFoods
                .map(food => food.province)
                .filter(Boolean)
        )].sort((a, b) => a.localeCompare(b, 'vi'));
    }, [normalizedFoods]);

    // ========================================
    // FILTER FOODS
    // ========================================

    const filteredFoods = useMemo(() => {
        const search = keyword.trim().toLowerCase();

        return normalizedFoods.filter(food => {
            const matchRegion =
                activeRegion === 'Tất cả' ||
                food.region === activeRegion;

            const matchProvince =
                activeProvince === 'Tất cả' ||
                food.province === activeProvince;

            const matchKeyword =
                !search ||
                food.name?.toLowerCase().includes(search) ||
                food.province?.toLowerCase().includes(search) ||
                food.description?.toLowerCase().includes(search);

            return matchRegion && matchProvince && matchKeyword;
        });
    }, [normalizedFoods, activeRegion, activeProvince, keyword]);

    // ========================================
    // GROUP RESTAURANTS
    // ========================================

    const restaurantLocations = useMemo(() => {
        const restaurantMap = new Map();

        filteredFoods.forEach(food => {
            food.restaurants.forEach(restaurant => {
                if (!restaurant.id) return;

                const id = String(restaurant.id);

                if (!restaurantMap.has(id)) {
                    restaurantMap.set(id, {
                        id: restaurant.id,
                        name: restaurant.name || 'Nhà hàng chưa có tên',
                        address: restaurant.address || '',
                        phone: restaurant.phone || '',
                        description: restaurant.description || '',
                        image: restaurant.image || '',
                        latitude: restaurant.latitude ?? restaurant.lat,
                        longitude: restaurant.longitude ?? restaurant.lng,
                        province_latitude: restaurant.province_latitude,
                        province_longitude: restaurant.province_longitude,
                        google_maps_url: restaurant.google_maps_url || '',
                        slug: restaurant.slug || '',
                        province: restaurant.province || food.province,
                        region: restaurant.region || food.region,
                        linkedFoods: []
                    });
                }

                const current = restaurantMap.get(id);

                if (!current.description && restaurant.description) {
                    current.description = restaurant.description;
                }

                if (!current.image && restaurant.image) {
                    current.image = restaurant.image;
                }

                if (current.latitude == null && restaurant.latitude != null) {
                    current.latitude = restaurant.latitude;
                }

                if (current.longitude == null && restaurant.longitude != null) {
                    current.longitude = restaurant.longitude;
                }

                const exists = current.linkedFoods.some(
                    item => String(item.id) === String(food.id)
                );

                if (!exists) {
                    current.linkedFoods.push({
                        id: food.id,
                        name: food.name,
                        slug: food.slug
                    });
                }
            });
        });

        return [...restaurantMap.values()];
    }, [filteredFoods]);

    // ========================================
    // SIDEBAR LOCATIONS
    // ========================================

    const displayedLocations = useMemo(() => {
        const locations = [];

        if (activeType === 'all' || activeType === 'food') {
            filteredFoods.forEach(food => {
                locations.push({
                    ...food,
                    type: 'food',
                    locationId: `food-${food.id}`
                });
            });
        }

        if (activeType === 'all' || activeType === 'restaurant') {
            restaurantLocations.forEach(restaurant => {
                locations.push({
                    ...restaurant,
                    type: 'restaurant',
                    locationId: `restaurant-${restaurant.id}`
                });
            });
        }

        return locations;
    }, [filteredFoods, restaurantLocations, activeType]);

    // ========================================
    // MARKERS
    // ========================================

    const foodMarkers = useMemo(() => {
        return filteredFoods
            .map(food => ({
                ...food,
                type: 'food',
                locationId: `food-${food.id}`,
                position: getFoodCoordinates(food)
            }))
            .filter(food => food.position);
    }, [filteredFoods]);

    // Marker nhà hàng chỉ dùng tọa độ riêng của nhà hàng.
    const restaurantMarkers = useMemo(() => {
        return restaurantLocations
            .map(restaurant => ({
                ...restaurant,
                type: 'restaurant',
                locationId: `restaurant-${restaurant.id}`,
                position: getCoordinates(restaurant)
            }))
            .filter(restaurant => restaurant.position);
    }, [restaurantLocations]);

    const visibleMarkers = useMemo(() => {
        const markers = [];

        if (activeType === 'all' || activeType === 'restaurant') {
            markers.push(...restaurantMarkers);
        }

        if (activeType === 'all' || activeType === 'food') {
            markers.push(...foodMarkers);
        }

        return markers;
    }, [activeType, restaurantMarkers, foodMarkers]);

    // ========================================
    // SELECT LOCATION
    // ========================================

    const handleSelectLocation = useCallback((location) => {
        setSelectedLocation(location);

        const position = getLocationCoordinates(location);

        if (!position) {
            setMapPosition(null);
            setPendingPopupId(null);
            return;
        }

        setMapPosition(position);
        setPendingPopupId(location.locationId);
    }, []);

    const handleSelectRestaurant = useCallback((restaurant) => {
        const location = {
            ...restaurant,
            type: 'restaurant',
            locationId: `restaurant-${restaurant.id}`
        };

        setSelectedLocation(location);

        const position = getCoordinates(location);

        if (!position) {
            setMapPosition(null);
            setPendingPopupId(null);
            return;
        }

        setMapPosition(position);
        setPendingPopupId(location.locationId);
    }, []);

    // ========================================
    // FILTER HANDLERS
    // ========================================

    const clearSelection = () => {
        setSelectedLocation(null);
        setMapPosition(null);
        setPendingPopupId(null);
    };

    const handleRegionChange = (region) => {
        setActiveRegion(region);
        setActiveProvince('Tất cả');
        clearSelection();
    };

    const handleProvinceChange = (province) => {
        setActiveProvince(province);
        clearSelection();
    };

    const handleTypeChange = (type) => {
        setActiveType(type);
        clearSelection();
    };

    // ========================================
    // GOOGLE MAPS
    // ========================================

    const getGoogleMapsUrl = (restaurant) => {
        if (restaurant.google_maps_url) {
            return restaurant.google_maps_url;
        }

        const coordinates = getCoordinates(restaurant);

        if (coordinates) {
            return `https://www.google.com/maps/dir/?api=1&destination=${coordinates[0]},${coordinates[1]}`;
        }

        if (restaurant.address) {
            return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                restaurant.address
            )}`;
        }

        return '';
    };

    // ========================================
    // RESTAURANT POPUP
    // ========================================

    const renderRestaurantPopup = (restaurant) => {
        const directionsUrl = getGoogleMapsUrl(restaurant);

        return (
            <div className="map-food-popup restaurant-popup">
                {restaurant.image && (
                    <img
                        className="map-food-popup-image"
                        src={restaurant.image}
                        alt={restaurant.name}
                        onError={(event) => {
                            event.currentTarget.style.display = 'none';
                        }}
                    />
                )}

                <span className="map-food-popup-type">
                    Nhà hàng · {restaurant.province || 'Việt Nam'}
                </span>

                <h3>{restaurant.name}</h3>

                <p className="map-food-popup-address">
                    <span className="map-food-popup-dot">●</span>
                    {restaurant.address || 'Chưa cập nhật địa chỉ'}
                </p>

                {restaurant.phone && (
                    <p className="map-food-popup-description">
                        Điện thoại: {restaurant.phone}
                    </p>
                )}

                {restaurant.description && (
                    <p className="map-food-popup-description">
                        {restaurant.description}
                    </p>
                )}

                <div className="map-food-popup-dishes">
                    <strong>Món ăn liên quan</strong>

                    <div className="map-food-popup-dish-list">
                        {restaurant.linkedFoods.length > 0 ? (
                            restaurant.linkedFoods.map(dish => (
                                dish.slug ? (
                                    <Link
                                        key={dish.id}
                                        to={`/mon-an/${encodeURIComponent(dish.slug)}`}
                                        onClick={event => event.stopPropagation()}
                                    >
                                        {dish.name}
                                    </Link>
                                ) : (
                                    <span key={dish.id}>{dish.name}</span>
                                )
                            ))
                        ) : (
                            <small>Chưa có thông tin món ăn.</small>
                        )}
                    </div>
                </div>

                {directionsUrl && (
                    <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="map-food-popup-google-link"
                        onClick={event => event.stopPropagation()}
                    >
                        <span>↗</span>
                        Chỉ đường trên Google Maps
                    </a>
                )}

                <Link
                    to={`/nha-hang/${restaurant.slug || restaurant.id}`}
                    className="map-food-detail-button"
                    onClick={event => event.stopPropagation()}
                >
                    Trang chi tiết <span>→</span>
                </Link>
            </div>
        );
    };

    // ========================================
    // FOOD POPUP
    // ========================================

    const renderFoodPopup = (food) => (
        <div className="map-food-popup food-popup">
            {food.image && (
                <img
                    className="map-food-popup-image"
                    src={food.image}
                    alt={food.name}
                    onError={(event) => {
                        event.currentTarget.style.display = 'none';
                    }}
                />
            )}

            <span className="map-food-popup-type">
                Đặc sản {food.region || 'Việt Nam'}
            </span>

            <h3>{food.name}</h3>

            <span className="map-food-popup-region">
                {food.province}
            </span>

            <p className="map-food-popup-description">
                {food.description || 'Chưa có mô tả món ăn.'}
            </p>

            <p className="map-food-popup-description">
                <small>
                    Vị trí đại diện của tỉnh/thành, không phải địa chỉ quán cụ thể.
                </small>
            </p>

            {/* NHÀ HÀNG LIÊN KẾT VỚI MÓN ĂN */}
            {food.restaurants?.length > 0 && (
                <div className="map-food-linked-restaurants">
                    <strong>Địa điểm thưởng thức</strong>

                    {food.restaurants.map(restaurant => {
                        const hasCoordinates = Boolean(
                            getCoordinates(restaurant)
                        );

                        return (
                            <div
                                className="map-food-linked-restaurant"
                                key={restaurant.id}
                            >
                                <div className="map-food-linked-restaurant-info">
                                    <strong>{restaurant.name}</strong>
                                    <small>
                                        {restaurant.address || 'Chưa cập nhật địa chỉ'}
                                    </small>
                                </div>

                                <button
                                    type="button"
                                    className="map-food-restaurant-locate-button"
                                    title={
                                        hasCoordinates
                                            ? 'Định vị nhà hàng trên bản đồ'
                                            : 'Nhà hàng chưa có tọa độ riêng'
                                    }
                                    disabled={!hasCoordinates}
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        handleSelectRestaurant(restaurant);
                                    }}
                                >
                                    <span>⌂</span>
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {food.slug && (
                <Link
                    to={`/mon-an/${encodeURIComponent(food.slug)}`}
                    className="map-food-detail-button"
                    onClick={event => event.stopPropagation()}
                >
                    Xem chi tiết món ăn <span>→</span>
                </Link>
            )}
        </div>
    );

    // ========================================
    // MAP FIT KEY
    // ========================================

    const fitKey = [
        activeRegion,
        activeProvince,
        activeType,
        keyword,
        visibleMarkers.map(item => item.locationId).join(',')
    ].join('-');

    // ========================================
    // RENDER
    // ========================================

    return (
        <div className="map-food-page">

            <section className="map-food-header">
                <div className="map-food-heading">
                    <div className="map-food-heading-content">
                        <span className="map-food-eyebrow">
                            FOODTRIP · FOOD DISCOVERY
                        </span>

                        <h1>Bản đồ món ngon Việt Nam</h1>

                        <p>
                            Khám phá những món đặc sản nổi tiếng và các địa
                            điểm thưởng thức ẩm thực trên khắp ba miền.
                        </p>
                    </div>
                </div>

                <div className="map-food-header-icon">
                    🗺️
                </div>
            </section>

            <div className="map-food-layout">

                <aside className="map-food-sidebar">

                    <div className="map-food-search">
                        <span>⌕</span>

                        <input
                            type="text"
                            placeholder="Tìm món ăn, tỉnh thành..."
                            value={keyword}
                            onChange={event => {
                                setKeyword(event.target.value);
                                clearSelection();
                            }}
                        />

                        {keyword && (
                            <button
                                type="button"
                                onClick={() => {
                                    setKeyword('');
                                    clearSelection();
                                }}
                                aria-label="Xóa từ khóa"
                            >
                                ×
                            </button>
                        )}
                    </div>

                    <div className="map-food-filter-section">
                        <h3>Khám phá theo vùng miền</h3>

                        <div className="map-food-region-list">
                            {REGIONS.map(region => (
                                <button
                                    key={region}
                                    type="button"
                                    className={activeRegion === region ? 'active' : ''}
                                    onClick={() => handleRegionChange(region)}
                                >
                                    {region}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="map-food-province-section">
                        <div className="map-food-province-heading">
                            <h3>Tỉnh / thành phố</h3>

                            {activeProvince !== 'Tất cả' && (
                                <button
                                    type="button"
                                    onClick={() => handleProvinceChange('Tất cả')}
                                >
                                    Xóa lọc
                                </button>
                            )}
                        </div>

                        <div className="map-food-province-list">
                            <button
                                type="button"
                                className={activeProvince === 'Tất cả' ? 'active' : ''}
                                onClick={() => handleProvinceChange('Tất cả')}
                            >
                                Tất cả
                            </button>

                            {provinces
                                .filter(province =>
                                    activeRegion === 'Tất cả' ||
                                    getRegion(province) === activeRegion
                                )
                                .map(province => (
                                    <button
                                        key={province}
                                        type="button"
                                        className={activeProvince === province ? 'active' : ''}
                                        onClick={() => handleProvinceChange(province)}
                                    >
                                        {province}
                                    </button>
                                ))}
                        </div>
                    </div>

                    <div className="map-food-type-filter">
                        <h3>Hiển thị</h3>

                        <div className="map-food-type-list">
                            <button
                                type="button"
                                className={activeType === 'all' ? 'active' : ''}
                                onClick={() => handleTypeChange('all')}
                            >
                                Tất cả
                            </button>

                            <button
                                type="button"
                                className={activeType === 'food' ? 'active' : ''}
                                onClick={() => handleTypeChange('food')}
                            >
                                <span className="food-type-dot" />
                                Món ăn
                            </button>

                            <button
                                type="button"
                                className={activeType === 'restaurant' ? 'active' : ''}
                                onClick={() => handleTypeChange('restaurant')}
                            >
                                <span className="restaurant-type-dot" />
                                Nhà hàng
                            </button>
                        </div>
                    </div>

                    <div className="map-food-results-heading">
                        <div>
                            <h3>Địa điểm khám phá</h3>
                            <span>{displayedLocations.length} địa điểm</span>
                        </div>
                    </div>

                    <div className="map-food-location-list">
                        {loading ? (
                            <div className="map-food-loading">
                                <div className="map-food-loading-spinner" />
                                <p>Đang tải dữ liệu món ngon...</p>
                            </div>
                        ) : error ? (
                            <div className="map-food-empty">
                                <span>⚠️</span>
                                <p>{error}</p>
                            </div>
                        ) : displayedLocations.length === 0 ? (
                            <div className="map-food-empty">
                                <span>🔎</span>
                                <p>Không tìm thấy địa điểm phù hợp.</p>
                            </div>
                        ) : (
                            displayedLocations.map(location => {
                                const hasPosition = Boolean(
                                    getLocationCoordinates(location)
                                );

                                return (
                                    <button
                                        key={location.locationId}
                                        type="button"
                                        className={`map-food-location-item ${
                                            selectedLocation?.locationId === location.locationId
                                                ? 'selected'
                                                : ''
                                        }`}
                                        onClick={() => handleSelectLocation(location)}
                                    >
                                        <span className={`map-food-location-pin ${location.type}`}>
                                            {location.type === 'restaurant' ? '⌂' : '●'}
                                        </span>

                                        <span className="map-food-location-info">
                                            <strong>{location.name}</strong>

                                            <small>
                                                {location.province || 'Chưa cập nhật địa phương'}
                                            </small>

                                            <span>
                                                {location.type === 'restaurant'
                                                    ? location.address || 'Địa điểm thưởng thức'
                                                    : location.description || 'Đặc sản địa phương'}
                                            </span>

                                            <em>
                                                {location.type === 'restaurant'
                                                    ? 'Nhà hàng'
                                                    : 'Món đặc sản'}
                                                {!hasPosition && ' · Chưa có tọa độ'}
                                            </em>
                                        </span>

                                        <span className="map-food-location-arrow">›</span>
                                    </button>
                                );
                            })
                        )}
                    </div>

                    <div className="map-food-sidebar-note">
                        <span>ⓘ</span>
                        <p>
                            Chọn một địa điểm để xem vị trí trên bản đồ.
                            Vị trí món ăn chưa có tọa độ riêng sẽ đại diện cho tỉnh/thành.
                        </p>
                    </div>
                </aside>

                <section className="map-food-map-wrapper">

                    <div className="map-food-map-topbar">
                        <div>
                            <span className="map-food-live-dot" />
                            <strong>Bản đồ khám phá ẩm thực</strong>
                        </div>

                        <span>{visibleMarkers.length} vị trí có tọa độ</span>
                    </div>

                    <MapContainer
                        center={[16.0471, 108.2068]}
                        zoom={5}
                        scrollWheelZoom={true}
                        className="map-food-map"
                    >
                        <TileLayer
                            attribution="&copy; OpenStreetMap contributors"
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />

                        <MapFitBounds
                            locations={visibleMarkers}
                            fitKey={fitKey}
                        />

                        <MapFocus
                            position={mapPosition}
                            pendingPopupId={pendingPopupId}
                            markerRefs={markerRefs}
                        />

                        {/* RESTAURANT MARKERS - GREEN */}
                        {(activeType === 'all' || activeType === 'restaurant') &&
                            restaurantMarkers.map(restaurant => (
                                <Marker
                                    key={`restaurant-${restaurant.id}`}
                                    ref={marker => {
                                        const id = `restaurant-${restaurant.id}`;

                                        if (marker) {
                                            markerRefs.current.set(id, marker);
                                        } else {
                                            markerRefs.current.delete(id);
                                        }
                                    }}
                                    position={restaurant.position}
                                    icon={createMarkerIcon(
                                        'restaurant',
                                        selectedLocation?.type === 'restaurant' &&
                                        String(selectedLocation.id) === String(restaurant.id)
                                    )}
                                    eventHandlers={{
                                        click: () => {
                                            const location = {
                                                ...restaurant,
                                                type: 'restaurant',
                                                locationId: `restaurant-${restaurant.id}`
                                            };

                                            setSelectedLocation(location);
                                            setMapPosition(restaurant.position);
                                            setPendingPopupId(location.locationId);
                                        }
                                    }}
                                >
                                    <Popup
                                        className="map-food-leaflet-popup"
                                        closeButton={true}
                                        autoPan={true}
                                        maxWidth={280}
                                        minWidth={220}
                                    >
                                        {renderRestaurantPopup(restaurant)}
                                    </Popup>
                                </Marker>
                            ))}

                        {/* FOOD MARKERS */}
                        {(activeType === 'all' || activeType === 'food') &&
                            foodMarkers.map(food => (
                                <Marker
                                    key={`food-${food.id}`}
                                    ref={marker => {
                                        const id = `food-${food.id}`;

                                        if (marker) {
                                            markerRefs.current.set(id, marker);
                                        } else {
                                            markerRefs.current.delete(id);
                                        }
                                    }}
                                    position={food.position}
                                    icon={createMarkerIcon(
                                        'food',
                                        selectedLocation?.type === 'food' &&
                                        String(selectedLocation.id) === String(food.id)
                                    )}
                                    eventHandlers={{
                                        click: () => {
                                            const location = {
                                                ...food,
                                                type: 'food',
                                                locationId: `food-${food.id}`
                                            };

                                            setSelectedLocation(location);
                                            setMapPosition(food.position);
                                            setPendingPopupId(location.locationId);
                                        }
                                    }}
                                >
                                    <Popup
                                        className="map-food-leaflet-popup"
                                        closeButton={true}
                                        autoPan={true}
                                        maxWidth={280}
                                        minWidth={220}
                                    >
                                        {renderFoodPopup(food)}
                                    </Popup>
                                </Marker>
                            ))}
                    </MapContainer>
                </section>
            </div>
        </div>
    );
}

export default MapFoodPage;
