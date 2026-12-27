import { createContext, useCallback, useContext, useState } from "react";

const BootContext = createContext({
    appReady: false,
    markAppReady: () => {},
});

export function BootProvider({ children }) {
    const [appReady, setAppReady] = useState(false);

    const markAppReady = useCallback(() => {
        setAppReady(true);
    }, []);

    return (
        <BootContext.Provider value={{ appReady, markAppReady }}>
            {children}
        </BootContext.Provider>
    );
}

export function useBoot() {
    return useContext(BootContext);
}
