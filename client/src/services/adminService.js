import api from './api';

// Dashboard
export const getDashboardStats = async (params) => (await api.get('/admin/dashboard/stats', { params })).data;
export const getDashboardBookings = async (params) => (await api.get('/admin/dashboard/bookings', { params })).data;
export const getRevenueChart = async () => (await api.get('/admin/dashboard/revenue')).data;
export const getPopularGames = async () => (await api.get('/admin/dashboard/popular-games')).data;

// Games
export const getAdminGames = async () => (await api.get('/games/admin/all')).data;
export const createAdminGame = async (data) => (await api.post('/games/admin', data)).data;
export const updateAdminGame = async (id, data) => (await api.put(`/games/admin/${id}`, data)).data;
export const deleteAdminGame = async (id) => (await api.delete(`/games/admin/${id}`)).data;
export const toggleAdminGameStatus = async (id) => (await api.patch(`/games/admin/${id}/status`)).data;

// Resources
export const getAdminResources = async (gameId) => (await api.get('/resources/admin/all', { params: { gameId } })).data;
export const createAdminResource = async (data) => (await api.post('/resources/admin', data)).data;
export const updateAdminResource = async (id, data) => (await api.put(`/resources/admin/${id}`, data)).data;
export const deleteAdminResource = async (id) => (await api.delete(`/resources/admin/${id}`)).data;
export const addMaintenanceBlock = async (id, data) => (await api.post(`/resources/admin/${id}/maintenance`, data)).data;
export const removeMaintenanceBlock = async (id, mId) => (await api.delete(`/resources/admin/${id}/maintenance/${mId}`)).data;

// Bookings
export const getAdminBookings = async (params) => (await api.get('/bookings/admin/list', { params })).data;
export const createAdminBooking = async (data) => (await api.post('/bookings/admin/create', data)).data;
export const updateAdminBookingStatus = async (id, data) => (await api.patch(`/bookings/admin/${id}/status`, data)).data;

// Rates
export const getRates = async () => (await api.get('/rates')).data;
export const updateGameRate = async (gameId, data) => (await api.put(`/rates/admin/${gameId}`, data)).data;

// Business Hours
export const getBusinessHours = async () => (await api.get('/business-hours')).data;
export const updateBusinessHours = async (hours) => (await api.put('/business-hours/admin', { hours })).data;
export const addException = async (data) => (await api.post('/business-hours/admin/exceptions', data)).data;
export const deleteException = async (id) => (await api.delete(`/business-hours/admin/exceptions/${id}`)).data;

// Customers
export const getCustomers = async (params) => (await api.get('/admin/customers/admin', { params })).data;
export const getCustomerDetails = async (id) => (await api.get(`/admin/customers/admin/${id}`)).data;
export const toggleCustomerStatus = async (id) => (await api.patch(`/admin/customers/admin/${id}/status`)).data;

// Staff Accounts & Permissions (Admin Only)
export const getStaffPermissionsCatalog = async () => (await api.get('/admin/staff/permissions')).data;
export const getStaffAccounts = async () => (await api.get('/admin/staff')).data;
export const createStaffAccount = async (data) => (await api.post('/admin/staff', data)).data;
export const updateStaffAccount = async (id, data) => (await api.put(`/admin/staff/${id}`, data)).data;
export const deleteStaffAccount = async (id) => (await api.delete(`/admin/staff/${id}`)).data;

// Offers
export const getAdminOffers = async () => (await api.get('/offers/admin')).data;
export const createAdminOffer = async (data) => (await api.post('/offers/admin', data)).data;
export const updateAdminOffer = async (id, data) => (await api.put(`/offers/admin/${id}`, data)).data;
export const deleteAdminOffer = async (id) => (await api.delete(`/offers/admin/${id}`)).data;

// Content & Settings
export const getSiteSettings = async () => (await api.get('/site-settings')).data;
export const updateSiteSettings = async (data) => (await api.put('/site-settings/admin', data)).data;

// Gallery
export const getGallery = async (category) => (await api.get('/gallery', { params: { category } })).data;
export const createGalleryItem = async (data) => (await api.post('/gallery/admin', data)).data;
export const updateGalleryItem = async (id, data) => (await api.put(`/gallery/admin/${id}`, data)).data;
export const deleteGalleryItem = async (id) => (await api.delete(`/gallery/admin/${id}`)).data;

// Image Upload (from System / Phone)
export const uploadAdminImage = async (file) => {
  const formData = new FormData();
  formData.append('image', file);
  const res = await api.post('/uploads/image', formData);
  return res.data;
};
