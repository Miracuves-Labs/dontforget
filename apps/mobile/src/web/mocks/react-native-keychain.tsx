export const setGenericPassword = async () => true;
export const getGenericPassword = async () => null;
export const resetGenericPassword = async () => true;
export const getInternetCredentials = async (service: string, serviceUser: string) => Promise<{ password: string } | false>;
export const setInternetCredentials = async (service: string, serviceUser: string, accessToken: string, password: string) => Promise<void>;