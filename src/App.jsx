import React from 'react';
import { AdminLogin } from './components/AdminLogin.jsx';
import { ContractApp } from './components/ContractApp.jsx';

export const App = () => {
    const [user, setUser] = React.useState(null);
    if (!user) {
        return <AdminLogin onSuccess={setUser} />;
    }
    return <ContractApp currentUser={user} onLogout={()=>setUser(null)} />;
};
