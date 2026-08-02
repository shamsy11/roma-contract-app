import React from 'react';
import { __ENV } from '../utils/env.js';

export const AdminLogin = ({ onSuccess }) => {
    const [user, setUser] = React.useState("");
    const [pass, setPass] = React.useState("");
    const [error, setError] = React.useState("");
    const [showPass, setShowPass] = React.useState(false);
    const [loading, setLoading] = React.useState(false);
    const [shake, setShake] = React.useState(false);
    
    const enc = new TextEncoder();
    const toHex = (buf) => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    const digest = async (text) => {
        try {
            if (window.crypto && window.crypto.subtle) {
                const data = enc.encode(text);
                const hash = await window.crypto.subtle.digest('SHA-256', data);
                return toHex(hash);
            }
        } catch {}
        try {
            const nodeCrypto = typeof require === 'function' ? require('crypto') : null;
            if (nodeCrypto) {
                const h = nodeCrypto.createHash('sha256').update(text, 'utf8').digest('hex');
                return h;
            }
        } catch {}
        return text;
    };
    
    React.useEffect(() => {
        (async () => {
            const uKey = 'romaAdminUserHash';
            const pKey = 'romaAdminPassHash';
            if (!localStorage.getItem(uKey) || !localStorage.getItem(pKey)) {
                const defUser = __ENV.DEFAULT_ADMIN_USER || 'roma';
                const defPass = __ENV.DEFAULT_ADMIN_PASS || '';
                localStorage.setItem(uKey, await digest(defUser));
                localStorage.setItem(pKey, await digest(defPass));
            }
        })();
    }, []);
    
    const submit = async () => {
        if (!user || !pass) {
            setError('الرجاء إدخال اسم المستخدم وكلمة المرور');
            setShake(true);
            setTimeout(() => setShake(false), 500);
            return;
        }
        
        setLoading(true);
        setError('');
        
        const uKey = 'romaAdminUserHash';
        const pKey = 'romaAdminPassHash';
        const okU = localStorage.getItem(uKey);
        const okP = localStorage.getItem(pKey);
        const inU = await digest(user);
        const inP = await digest(pass);
        
        // Simulate network delay for better UX
        await new Promise(r => setTimeout(r, 500));
        
        if (inU === okU && inP === okP) {
            onSuccess('roma');
        } else {
            setError('بيانات الدخول غير صحيحة');
            setShake(true);
            setTimeout(() => setShake(false), 500);
            setLoading(false);
        }
    };
    
    const handleKeyPress = (e) => {
        if (e.key === 'Enter') submit();
    };
    
    return (
        <div className="login-container" style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 25%, #f093fb 50%, #4facfe 75%, #00f2fe 100%)',
            backgroundSize: '400% 400%',
            animation: 'gradientShift 15s ease infinite',
            position: 'relative',
            overflow: 'hidden'
        }}>
            {/* Animated background patterns */}
            <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                opacity: 0.1,
                backgroundImage: `radial-gradient(circle at 25% 25%, rgba(255,255,255,0.3) 0%, transparent 50%),
                                  radial-gradient(circle at 75% 75%, rgba(255,255,255,0.3) 0%, transparent 50%)`,
                animation: 'float 20s ease-in-out infinite'
            }}></div>
            
            {/* Login Card */}
            <div className="login-card" style={{
                width: '100%',
                maxWidth: '440px',
                margin: '20px',
                background: 'rgba(255, 255, 255, 0.95)',
                backdropFilter: 'blur(20px)',
                borderRadius: '24px',
                padding: '48px 40px',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(255, 255, 255, 0.1)',
                animation: 'fadeInUp 0.6s ease-out',
                position: 'relative',
                zIndex: 1
            }}>
                {/* Logo/Icon */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    marginBottom: '32px',
                    animation: 'bounce 2s ease-in-out infinite'
                }}>
                    <div style={{
                        width: '80px',
                        height: '80px',
                        background: 'linear-gradient(135deg, #d4af37 0%, #f4e5b1 100%)',
                        borderRadius: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 10px 30px rgba(212, 175, 55, 0.4)',
                        transform: 'rotate(-5deg)',
                        transition: 'all 0.3s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'rotate(0deg) scale(1.05)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'rotate(-5deg) scale(1)'}
                    >
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                            <polyline points="9 22 9 12 15 12 15 22"></polyline>
                        </svg>
                    </div>
                </div>
                
                {/* Title */}
                <h2 style={{
                    fontSize: '28px',
                    fontWeight: '800',
                    textAlign: 'center',
                    marginBottom: '8px',
                    background: 'linear-gradient(135deg, #d4af37 0%, #aa8c2c 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text'
                }}>تسجيل الدخول</h2>
                
                <p style={{
                    textAlign: 'center',
                    color: '#6b7280',
                    fontSize: '14px',
                    marginBottom: '32px'
                }}>مرحباً بك في نظام عقود عقارات روما</p>
                
                {/* Form */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {/* Username Field */}
                    <div style={{ position: 'relative' }}>
                        <label style={{
                            display: 'block',
                            fontSize: '13px',
                            fontWeight: '600',
                            color: '#374151',
                            marginBottom: '8px',
                            paddingRight: '4px'
                        }}>اسم المستخدم</label>
                        <div style={{ position: 'relative' }}>
                            <div style={{
                                position: 'absolute',
                                right: '16px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: '#9ca3af',
                                pointerEvents: 'none'
                            }}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                                    <circle cx="12" cy="7" r="4"></circle>
                                </svg>
                            </div>
                            <input
                                type="text"
                                value={user}
                                onChange={(e) => setUser(e.target.value)}
                                onKeyPress={handleKeyPress}
                                placeholder="أدخل اسم المستخدم"
                                autoFocus
                                style={{
                                    width: '100%',
                                    padding: '14px 48px 14px 16px',
                                    fontSize: '15px',
                                    border: '2px solid #e5e7eb',
                                    borderRadius: '12px',
                                    outline: 'none',
                                    transition: 'all 0.3s ease',
                                    backgroundColor: '#f9fafb'
                                }}
                                onFocus={(e) => {
                                    e.target.style.borderColor = '#d4af37';
                                    e.target.style.backgroundColor = '#ffffff';
                                    e.target.style.boxShadow = '0 0 0 4px rgba(212, 175, 55, 0.1)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.borderColor = '#e5e7eb';
                                    e.target.style.backgroundColor = '#f9fafb';
                                    e.target.style.boxShadow = 'none';
                                }}
                            />
                        </div>
                    </div>
                    
                    {/* Password Field */}
                    <div style={{ position: 'relative' }}>
                        <label style={{
                            display: 'block',
                            fontSize: '13px',
                            fontWeight: '600',
                            color: '#374151',
                            marginBottom: '8px',
                            paddingRight: '4px'
                        }}>كلمة المرور</label>
                        <div style={{ position: 'relative' }}>
                            <div style={{
                                position: 'absolute',
                                right: '16px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: '#9ca3af',
                                pointerEvents: 'none'
                            }}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                                    <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                                </svg>
                            </div>
                            <input
                                type={showPass ? "text" : "password"}
                                value={pass}
                                onChange={(e) => setPass(e.target.value)}
                                onKeyPress={handleKeyPress}
                                placeholder="أدخل كلمة المرور"
                                style={{
                                    width: '100%',
                                    padding: '14px 48px',
                                    fontSize: '15px',
                                    border: '2px solid #e5e7eb',
                                    borderRadius: '12px',
                                    outline: 'none',
                                    transition: 'all 0.3s ease',
                                    backgroundColor: '#f9fafb'
                                }}
                                onFocus={(e) => {
                                    e.target.style.borderColor = '#d4af37';
                                    e.target.style.backgroundColor = '#ffffff';
                                    e.target.style.boxShadow = '0 0 0 4px rgba(212, 175, 55, 0.1)';
                                }}
                                onBlur={(e) => {
                                    e.target.style.borderColor = '#e5e7eb';
                                    e.target.style.backgroundColor = '#f9fafb';
                                    e.target.style.boxShadow = 'none';
                                }}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPass(!showPass)}
                                style={{
                                    position: 'absolute',
                                    left: '16px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: '#9ca3af',
                                    padding: '4px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    transition: 'color 0.2s'
                                }}
                                onMouseEnter={(e) => e.currentTarget.style.color = '#d4af37'}
                                onMouseLeave={(e) => e.currentTarget.style.color = '#9ca3af'}
                            >
                                {showPass ? (
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                        <line x1="1" y1="1" x2="23" y2="23"></line>
                                    </svg>
                                ) : (
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                        <circle cx="12" cy="12" r="3"></circle>
                                    </svg>
                                )}
                            </button>
                        </div>
                    </div>
                    
                    {/* Error Message */}
                    {error && (
                        <div style={{
                            padding: '12px 16px',
                            backgroundColor: '#fef2f2',
                            border: '1px solid #fecaca',
                            borderRadius: '10px',
                            color: '#dc2626',
                            fontSize: '14px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            animation: shake ? 'shake 0.5s' : 'fadeIn 0.3s'
                        }}>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10"></circle>
                                <line x1="12" y1="8" x2="12" y2="12"></line>
                                <line x1="12" y1="16" x2="12.01" y2="16"></line>
                            </svg>
                            <span>{error}</span>
                        </div>
                    )}
                    
                    {/* Submit Button */}
                    <button
                        onClick={submit}
                        disabled={loading}
                        style={{
                            width: '100%',
                            padding: '16px',
                            fontSize: '16px',
                            fontWeight: '700',
                            color: 'white',
                            background: loading ? '#9ca3af' : 'linear-gradient(135deg, #d4af37 0%, #aa8c2c 100%)',
                            border: 'none',
                            borderRadius: '12px',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            transition: 'all 0.3s ease',
                            boxShadow: '0 10px 25px rgba(212, 175, 55, 0.3)',
                            marginTop: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px'
                        }}
                        onMouseEnter={(e) => {
                            if (!loading) {
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 15px 35px rgba(212, 175, 55, 0.4)';
                            }
                        }}
                        onMouseLeave={(e) => {
                            if (!loading) {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = '0 10px 25px rgba(212, 175, 55, 0.3)';
                            }
                        }}
                        onMouseDown={(e) => {
                            if (!loading) e.currentTarget.style.transform = 'scale(0.98)';
                        }}
                        onMouseUp={(e) => {
                            if (!loading) e.currentTarget.style.transform = 'scale(1)';
                        }}
                    >
                        {loading ? (
                            <>
                                <div style={{
                                    width: '20px',
                                    height: '20px',
                                    border: '3px solid rgba(255,255,255,0.3)',
                                    borderTop: '3px solid white',
                                    borderRadius: '50%',
                                    animation: 'spin 1s linear infinite'
                                }}></div>
                                <span>جاري التحقق...</span>
                            </>
                        ) : (
                            <>
                                <span>دخول</span>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
                                    <polyline points="10 17 15 12 10 7"></polyline>
                                    <line x1="15" y1="12" x2="3" y2="12"></line>
                                </svg>
                            </>
                        )}
                    </button>
                </div>
                
                {/* Footer */}
                <div style={{
                    marginTop: '32px',
                    paddingTop: '24px',
                    borderTop: '1px solid #e5e7eb',
                    textAlign: 'center',
                    color: '#6b7280',
                    fontSize: '13px'
                }}>
                    <p>© 2026 نظام عقود عقارات روما</p>
                </div>
            </div>
        </div>
    );
};

