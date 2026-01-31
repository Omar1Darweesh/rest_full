import { Role, Screen } from '../types';

export const ROLE_PERMISSIONS: Record<Role | string, Screen[]> = {
    [Role.Admin]: Object.values(Screen), // All screens
    [Role.Manager]: Object.values(Screen), // All screens for now

    [Role.Cashier]: [
        Screen.Dashboard,
        Screen.POS,
        Screen.Orders,
        Screen.Customers,
        Screen.Delivery,
        Screen.Closing,
        Screen.About,
        Screen.Login
    ],

    [Role.Waiter]: [
        Screen.Dashboard,
        Screen.POS,
        Screen.Orders,
        Screen.About,
        Screen.Login
    ],

    [Role.Kitchen]: [
        Screen.Dashboard,
        Screen.Orders,
        Screen.Inventory,
        Screen.Menu,
        Screen.About,
        Screen.Login
    ],

    [Role.Driver]: [
        Screen.Dashboard,
        Screen.Delivery,
        Screen.Orders,
        Screen.About,
        Screen.Login
    ],

    // Default fallback for unknown roles
    'default': [Screen.Login]
};

export const hasPermission = (userRole: string, screen: Screen): boolean => {
    // 1. Get permissions for role, or default if not found
    const allowedScreens = ROLE_PERMISSIONS[userRole] || ROLE_PERMISSIONS['default'];

    // 2. Check if screen is allowed
    return allowedScreens.includes(screen);
};
