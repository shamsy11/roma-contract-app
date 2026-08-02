import React, { useState, useRef, useEffect } from 'react';
import { Section } from './ui/Section.jsx';
import { Input } from './ui/FormInput.jsx';

export const ContractApp = ({ currentUser, onLogout }) => {
    const loadScript = (src) => new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = resolve;
        s.onerror = () => reject(new Error(`فشل تحميل: ${src}`));
        document.head.appendChild(s);
    });
    const ensureJsPDF = async () => {
        if (!window.jspdf || !window.jspdf.jsPDF) {
            await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
        }
    };
    const ensurePdfJs = async () => {
        if (!window.pdfjsLib) {
            await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        }
    };
    const pdfToImage = async (file, pageNum = 1) => {
        await ensurePdfJs();
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await window.pdfjsLib.getDocument(arrayBuffer).promise;
        if (pageNum > pdf.numPages) return null;
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 3 });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        await page.render({ canvasContext: context, viewport: viewport }).promise;
        return canvas.toDataURL('image/jpeg', 0.9);
    };
    const firebaseConfig = {
        apiKey:            __ENV.FIREBASE_API_KEY             || '',
        authDomain:        __ENV.FIREBASE_AUTH_DOMAIN         || '',
        projectId:         __ENV.FIREBASE_PROJECT_ID          || '',
        storageBucket:     __ENV.FIREBASE_STORAGE_BUCKET      || '',
        messagingSenderId: __ENV.FIREBASE_MESSAGING_SENDER_ID || '',
        appId:             __ENV.FIREBASE_APP_ID              || ''
    };
    let firebaseReady = false;
    let firestoreDb = null;
    const ensureFirebase = async () => {
        if (!window.firebase) {
            await loadScript('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
        }
        if (!window.firebase.firestore) {
            await loadScript('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore-compat.js');
        }
        if (!firebaseReady) {
            window.firebase.initializeApp(firebaseConfig);
            firestoreDb = window.firebase.firestore();
            try {
                await firestoreDb.enablePersistence();
                console.log("Offline persistence enabled");
            } catch (err) {
                console.warn("Persistence failed", err);
            }
            firebaseReady = true;
        }
        return firestoreDb;
    };
    const [quality, setQuality] = useState(3);
    const [alertMsg, setAlertMsg] = useState('');
    const [loading, setLoading] = useState(false);
    const [logoDataUrl, setLogoDataUrl] = useState(localStorage.getItem('romaLogoDataUrl') || null);
    const [alertNumberThreshold, setAlertNumberThreshold] = useState(Number(localStorage.getItem('romaAlertNumberThreshold') || 0));
    const [alertAmountThreshold, setAlertAmountThreshold] = useState(Number(localStorage.getItem('romaAlertAmountThreshold') || 0));
    const [alertOverdueEnabled, setAlertOverdueEnabled] = useState(localStorage.getItem('romaAlertOverdueEnabled') === '1');
    const [notices, setNotices] = useState([]);
    const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const [showSettings, setShowSettings] = useState(false);
    const [showAbout, setShowAbout] = useState(false);
    const appVersion = (typeof window !== 'undefined' && window.appVersion) ? window.appVersion : '1.3.0';
    const [zoom, setZoom] = useState(1);
    const [previewWidth, setPreviewWidth] = useState(1000);
    const previewAreaRef = useRef(null);
    const [imgAR, setImgAR] = useState(2480/3508);
    const [showFrame, setShowFrame] = useState(true);
    const [newUser, setNewUser] = useState('');
    const [newPass, setNewPass] = useState('');
    const [settingsMsg, setSettingsMsg] = useState('');
    const enc2 = new TextEncoder();
    const toHex2 = (buf) => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    const digest2 = async (text) => {
        try {
            if (window.crypto && window.crypto.subtle) {
                const data = enc2.encode(text);
                const hash = await window.crypto.subtle.digest('SHA-256', data);
                return toHex2(hash);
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
    const saveCredentials = async () => {
        if (!newUser || !newPass) { setSettingsMsg('أدخل مستخدم وكلمة مرور'); return; }
        const uKey = 'romaAdminUserHash';
        const pKey = 'romaAdminPassHash';
        const uH = await digest2(newUser);
        const pH = await digest2(newPass);
        localStorage.setItem(uKey, uH);
        localStorage.setItem(pKey, pH);
        setSettingsMsg('تم تحديث بيانات الدخول');
        setNewUser('');
        setNewPass('');
        setTimeout(()=>setSettingsMsg(''), 2000);
    };
    const resetAppCache = async () => {
        try {
            localStorage.clear();
            if ('caches' in window) {
                const keys = await caches.keys();
                await Promise.all(keys.map(k => caches.delete(k)));
            }
            if ('serviceWorker' in navigator) {
                const regs = await navigator.serviceWorker.getRegistrations();
                await Promise.all(regs.map(r => r.unregister()));
            }
        } finally {
            location.reload();
        }
    };
    const [formData, setFormData] = useState({
        contract_no: "",
        contract_date: "",
        manual_contract_no: false,
        seller_name: "",
        seller_id: "",
        seller_phone: "",
        seller_address: "",
        buyer_name: "",
        buyer_id: "",
        buyer_phone: "",
        buyer_address: "",
        property_type: "",
        property_location: "",
        property_area: "",
        property_plot: "",
        property_boundaries: "",
        total_amount: "",
        paid_amount: "",
        paid_amount_text: "",
        remaining_amount: "",
        remaining_amount_text: "",
        payment_date: "",
        amount_text: "",
        clause3: "",
        clause4: "",
        clause6: "",
        notes: "",
        note_1: "",
        note_2: "",
        witness_1: "",
        witness_2: "",
        installments: [],
        qr_enabled: false,
        qr_text: ""
    });
    useEffect(() => {
        try {
            const saved = localStorage.getItem('romaFormData');
            if (saved) {
                const parsed = JSON.parse(saved);
                setFormData(fd => ({ ...fd, ...parsed }));
            }
        } catch {}
    }, []);
    useEffect(() => {
        try {
            localStorage.setItem('romaFormData', JSON.stringify(formData));
        } catch {}
    }, [formData]);
    useEffect(() => {
        const on = () => setOnline(true);
        const off = () => setOnline(false);
        window.addEventListener('online', on);
        window.addEventListener('offline', off);
        return () => {
            window.removeEventListener('online', on);
            window.removeEventListener('offline', off);
        };
    }, []);
    useEffect(() => {
        const t = Number(String(formData.total_amount || '').replace(/[^\d.]/g, ''));
        const p = Number(String(formData.paid_amount || '').replace(/[^\d.]/g, ''));
        if (!isNaN(t) && !isNaN(p)) {
            setFormData(fd => ({ ...fd, remaining_amount: String(Math.max(t - p, 0)) }));
        }
    }, [formData.total_amount, formData.paid_amount]);
    useEffect(() => {
        const p = Number(String(formData.paid_amount || '').replace(/[^\d.]/g, ''));
        if (!isNaN(p)) {
            const num = Math.round(p);
            const txt = typeof window.tafqit === 'function' ? (window.tafqit(num) + ' دينار عراقي') : (toArabicWords(num) + ' دينار عراقي');
            setFormData(fd => ({ ...fd, paid_amount_text: txt }));
        } else {
            setFormData(fd => ({ ...fd, paid_amount_text: "" }));
        }
    }, [formData.paid_amount]);
    useEffect(() => {
        const r = Number(String(formData.remaining_amount || '').replace(/[^\d.]/g, ''));
        if (!isNaN(r)) {
            const num = Math.round(r);
            const txt = typeof window.tafqit === 'function' ? (window.tafqit(num) + ' دينار عراقي') : (toArabicWords(num) + ' دينار عراقي');
            setFormData(fd => ({ ...fd, remaining_amount_text: txt }));
        } else {
            setFormData(fd => ({ ...fd, remaining_amount_text: "" }));
        }
    }, [formData.remaining_amount]);
    const queueOp = (op) => {
        try {
            const arr = JSON.parse(localStorage.getItem('romaPendingOps') || '[]');
            arr.push(op);
            localStorage.setItem('romaPendingOps', JSON.stringify(arr));
        } catch {}
    };
    const flushOps = async () => {
        try {
            const arr = JSON.parse(localStorage.getItem('romaPendingOps') || '[]');
            if (!arr.length) return;
            const db = await ensureFirebase();
            const rest = [];
            for (const op of arr) {
                try {
                    if (op.kind === 'log') {
                        await db.collection('logs').add(op.data);
                    } else if (op.kind === 'contract') {
                        await db.collection('contracts').add(op.data);
                        await db.collection('contracts_paths').doc(op.ym).collection('items').add(op.data);
                    }
                } catch {
                    rest.push(op);
                }
            }
            localStorage.setItem('romaPendingOps', JSON.stringify(rest));
        } catch {}
    };
    const mergeDefaults = () => {
        const base1 = defaultMapNew;
        const base2 = defaultMapPage2New;
        const next1 = { ...base1, ...fieldMap };
        const next2 = { ...base2, ...fieldMap2 };
        setFieldMap(next1);
        setFieldMap2(next2);
        try {
            localStorage.setItem(`romaFieldMap_${selectedContract}`, JSON.stringify(next1));
            localStorage.setItem(`romaFieldMap2_${selectedContract}`, JSON.stringify(next2));
        } catch {}
        addNotice('تم دمج الحقول الافتراضية');
    };
    useEffect(() => {
        if (online) flushOps();
    }, [online]);
    const saveDraft = () => {
        try {
            localStorage.setItem('romaDraft', JSON.stringify({ data: formData, contract_type: selectedContract }));
            addNotice('تم حفظ المسودة');
        } catch {}
    };
    const loadDraft = () => {
        try {
            const d = JSON.parse(localStorage.getItem('romaDraft') || 'null');
            if (d && d.data) {
                setFormData(d.data);
                if (d.contract_type) setSelectedContract(d.contract_type);
                addNotice('تم استرجاع المسودة');
            }
        } catch {}
    };
    const [previewLoading, setPreviewLoading] = useState(true);
    // ✂️ useEffect المكررة أُزيلت — النسخ الأصلية موجودة في الأعلى (سطر 629-652)
    const formatContractNo = (no) => {
        return String(no);
    };
    // ✂️ toArabicWords أُدمجت مع window.tafqit المحملة من tafqit.js
    const toArabicWords = (n) => {
        const num = Math.floor(Number(n));
        if (isNaN(num)) return '';
        return typeof window.tafqit === 'function' ? window.tafqit(num) : String(num);
    };
    const resolvePageSrc = (p) => {
        const custom = templates.find(t => t.name === selectedContract);
        if (custom) return p === 1 ? custom.page1 : custom.page2;
        return p === 1 ? page1SrcNew : page2SrcNew;
    };
    const ensureRendered = async (p) => {
        const expected = resolvePageSrc(p);
        try {
            if (typeof ReactDOM !== 'undefined' && ReactDOM.flushSync) {
                ReactDOM.flushSync(() => {
                    setSelectedPage(p);
                });
            } else {
                setSelectedPage(p);
            }
        } catch {
            setSelectedPage(p);
        }
        await new Promise(r => requestAnimationFrame(r));
        let tries = 0;
        while (tries < 60) {
            const imgEl = previewRef.current ? previewRef.current.querySelector('img') : null;
            const overlays = previewRef.current ? Array.from(previewRef.current.querySelectorAll('[data-page]')) : [];
            const allMatchPage = overlays.every(n => String(n.getAttribute('data-page')) === String(p));
            if (imgEl && imgEl.src && imgEl.src.includes(expected.split('?')[0]) && imgEl.complete && imgEl.naturalWidth > 0 && allMatchPage) break;
            await new Promise(r => setTimeout(r, 50));
            tries++;
        }
        await new Promise(r => requestAnimationFrame(r));
        await new Promise(r => setTimeout(r, 0));
    };
    const ensureOverlaysReady = async (p) => {
        let tries = 0;
        const expectedCount = p===1 
            ? Object.entries(fieldMap).filter(([name])=>!hiddenFields[name]).length
            : Object.entries(fieldMap2).filter(([name])=>PAGE2_ALLOW.has(name) && !hiddenFields[name]).length;
        while (tries < 60) {
            const overlays = previewRef.current ? Array.from(previewRef.current.querySelectorAll('[data-page]')) : [];
            const allMatchPage = overlays.every(n => String(n.getAttribute('data-page')) === String(p));
            if (overlays.length >= Math.max(1, Math.min(expectedCount, overlays.length)) && allMatchPage) break;
            await new Promise(r => setTimeout(r, 50));
            tries++;
        }
        await new Promise(r => requestAnimationFrame(r));
    };
    const uploadLogo = (file) => {
        if (!file) return;
        const r = new FileReader();
        r.onload = () => {
            const url = r.result;
            setLogoDataUrl(url);
            localStorage.setItem('romaLogoDataUrl', url);
        };
        r.readAsDataURL(file);
    };
    const clearLogo = () => {
        setLogoDataUrl(null);
        localStorage.removeItem('romaLogoDataUrl');
    };
    const addNotice = (text) => {
        setNotices(n => [...n.slice(-2), { id: Date.now(), text }]);
    };
    const evaluateAlerts = async () => {
        const no = computeCurrentNo();
        const today = new Date();
        const todayZero = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        
        const pd = formData.payment_date ? new Date(formData.payment_date) : null;
        if (alertNumberThreshold > 0 && no >= alertNumberThreshold) {
            addNotice(`تنبيه العدد: وصل ${no}`);
            await logEvent('alert_trigger', { kind: 'number', value: no });
        }
        if (alertOverdueEnabled && pd && pd < todayZero) {
            addNotice(`تنبيه تأخر التسديد: ${formData.payment_date}`);
            await logEvent('alert_trigger', { kind: 'overdue', payment_date: formData.payment_date });
        }
        
        if (alertOverdueEnabled && formData.installments && Array.isArray(formData.installments)) {
            formData.installments.forEach((inst, idx) => {
                if (inst.date) {
                    const iDate = new Date(inst.date);
                    if (iDate < todayZero) {
                        addNotice(`تنبيه قسط متأخر: دفعة ${idx + 1} (${inst.amount}) بتاريخ ${inst.date}`);
                    }
                }
            });
        }
    };
    const resetFormData = () => {
        setFormData({
            contract_no: "",
            contract_date: "",
            manual_contract_no: false,
            seller_name: "",
            seller_id: "",
            seller_phone: "",
            seller_address: "",
            buyer_name: "",
            buyer_id: "",
            buyer_phone: "",
            buyer_address: "",
            property_type: "",
            property_location: "",
            property_area: "",
            property_plot: "",
            property_boundaries: "",
            total_amount: "",
            paid_amount: "",
            paid_amount_text: "",
            remaining_amount: "",
            remaining_amount_text: "",
            payment_date: "",
            amount_text: "",
            clause4: "",
            clause6: "",
            notes: "",
            note_1: "",
            note_2: "",
            witness_1: "",
            witness_2: ""
        });
    };
    const validateBeforePrint = () => {
        const required = ['seller_name','buyer_name','property_type','total_amount'];
        const missing = required.filter(k => !formData[k] || String(formData[k]).trim().length === 0);
        if (missing.length > 0) {
            setAlertMsg('أكمل الحقول الأساسية قبل الطباعة');
            return false;
        }
        setAlertMsg('');
        return true;
    };
    useEffect(() => {
        evaluateAlerts();
    }, [formData.total_amount, formData.payment_date, selectedContract]);
    useEffect(() => {
        const preNo = computeCurrentNo();
        setFormData(fd => {
            if (!fd.manual_contract_no && String(fd.contract_no || '') !== String(preNo)) {
                return { ...fd, contract_no: String(preNo) };
            }
            return fd;
        });
    }, [formData.manual_contract_no, selectedContract]);
    useEffect(() => {
        (async () => {
            try {
                const db = await ensureFirebase();
                const snap = await db.collection('counters').doc(selectedContract || 'default').get();
                const nv = Number((snap.exists && snap.data() && snap.data().next) || 0);
                if (!isNaN(nv) && nv > 0 && !formData.manual_contract_no) {
                    setFormData(fd => ({ ...fd, contract_no: String(nv) }));
                    localStorage.setItem('romaContractNo', String(nv));
                    localStorage.setItem(`romaContractNo_${selectedContract || 'default'}`, String(nv));
                }
            } catch {}
        })();
    }, [selectedContract]);
    const nowInit = new Date();
    const initMonth = `${nowInit.getFullYear()}-${String(nowInit.getMonth()+1).padStart(2,'0')}`;
    const [reportsMonth, setReportsMonth] = useState(initMonth);
    const [reports, setReports] = useState([]);
    const [loadingReports, setLoadingReports] = useState(false);
    const fetchMonthlyReports = async () => {
        try {
            setLoadingReports(true);
            let cloudItems = [];
            try {
                const db = await ensureFirebase();
                const snap = await db.collection('contracts_paths').doc(reportsMonth).collection('items').orderBy('ts','desc').get();
                snap.forEach(d => cloudItems.push({ id: d.id, ...d.data() }));
            } catch {}
            let localItems = [];
            try {
                const key = `romaArchive_${reportsMonth}`;
                localItems = JSON.parse(localStorage.getItem(key) || '[]');
            } catch {}
            const seen = {};
            const merged = [...cloudItems, ...localItems].filter(it => {
                const k = `${String(it.contract_no || '')}-${String(it.ts || '')}`;
                if (seen[k]) return false;
                seen[k] = true;
                return true;
            }).sort((a,b) => String(b.ts || '').localeCompare(String(a.ts || '')));
            setReports(merged);
        } catch {
            try {
                const key = `romaArchive_${reportsMonth}`;
                const localItems = JSON.parse(localStorage.getItem(key) || '[]');
                setReports(localItems);
            } catch {
                setReports([]);
            }
        } finally {
            setLoadingReports(false);
        }
    };
    const saveOrSharePDF = async (doc, filename) => {
        const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
        if (isMobile && navigator.share && navigator.canShare) {
            try {
                const blob = doc.output('blob');
                const file = new File([blob], filename, { type: "application/pdf" });
                if (navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        files: [file],
                        title: 'عقد بيع',
                        text: 'تم إنشاء العقد بنجاح'
                    });
                    addNotice('تمت المشاركة بنجاح');
                    return;
                }
            } catch (err) {
                console.error('Share failed', err);
            }
        }
        doc.save(filename);
        addNotice('تم حفظ PDF بنجاح');
    };

    const exportMonthlyPDF = async () => {
        await ensureJsPDF();
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();
        let y = 12;
        doc.setFillColor(212, 175, 55);
        doc.rect(0, 0, pageW, 20, 'F');
        if (logoDataUrl) {
            try { doc.addImage(logoDataUrl, 'PNG', 6, 2.5, 17, 15); } catch {}
        }
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(15);
        doc.text(`تقارير العقود للشهر: ${reportsMonth}`, 26, 13);
        doc.setTextColor(0, 0, 0);
        const totalContracts = reports.length;
        const parseAmt = (v) => {
            const num = Number(String(v || '').replace(/[^\d.]/g, ''));
            return isNaN(num) ? 0 : num;
        };
        const totalAmount = reports.reduce((s, r) => s + parseAmt((r.data && r.data.total_amount) || 0), 0);
        y = 25;
        doc.setFontSize(11);
        doc.setTextColor(60, 60, 60);
        doc.text(`عدد العقود: ${totalContracts}`, 10, y);
        doc.text(`إجمالي المبالغ: ${totalAmount}`, 70, y);
        doc.setTextColor(0, 0, 0);
        y = 32;
        const headers = ['التاريخ','المستخدم','النوع','العدد','نوع العقار','المبلغ'];
        const widths = [45, 35, 22, 22, 56, 25];
        const drawHeader = () => {
            let x = 10;
            doc.setFillColor(170, 140, 44);
            doc.rect(8, y-6, pageW-16, 10, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(11);
            headers.forEach((h, i) => {
                doc.text(h, x, y);
                x += widths[i];
            });
            doc.setTextColor(0, 0, 0);
            y += 8;
        };
        const drawFooter = (pageNo) => {
            doc.setFontSize(10);
            doc.setTextColor(100, 100, 100);
            doc.text(`صفحة ${pageNo}`, pageW/2 - 10, pageH - 8);
            doc.setTextColor(0, 0, 0);
        };
        let pageNo = 1;
        drawHeader();
        const drawRow = (arr, idx) => {
            let x = 10;
            if (idx % 2 === 0) {
                doc.setFillColor(245, 245, 245);
                doc.rect(8, y-5, pageW-16, 8, 'F');
            }
            doc.setFontSize(10);
            arr.forEach((cell, i) => {
                const text = String(cell || '');
                doc.text(text, x, y, { maxWidth: widths[i] - 2 });
                x += widths[i];
            });
            y += 7;
            if (y > pageH - 20) {
                drawFooter(pageNo);
                doc.addPage();
                pageNo += 1;
                y = 25;
                doc.setFillColor(212, 175, 55);
                doc.rect(0, 0, pageW, 20, 'F');
                if (logoDataUrl) {
                    try { doc.addImage(logoDataUrl, 'PNG', 6, 2.5, 17, 15); } catch {}
                }
                doc.setTextColor(255, 255, 255);
                doc.setFontSize(15);
                doc.text(`تقارير العقود للشهر: ${reportsMonth}`, 26, 13);
                doc.setTextColor(0, 0, 0);
                y = 32;
                drawHeader();
            }
        };
        reports.forEach((r, idx) => {
            drawRow([r.ts, r.user, r.contract_type, r.contract_no, (r.data && r.data.property_type) || '', (r.data && r.data.total_amount) || ''], idx);
        });
        drawFooter(pageNo);
        await saveOrSharePDF(doc, `contracts-${reportsMonth}.pdf`);
    };
    const loadLastContract = async () => {
        try {
            const db = await ensureFirebase();
            const snap = await db.collection('contracts').orderBy('ts','desc').limit(1).get();
            if (!snap.empty) {
                const d = snap.docs[0].data();
                if (d && d.data) setFormData(d.data);
                if (d && d.contract_type) setSelectedContract(d.contract_type);
                setSelectedPage(1);
            }
        } catch {}
    };
    

    const previewRef = useRef(null);
    const [selectedPage, setSelectedPage] = useState(1);
    const VERSION_NEW = 'v2';
    const VERSION_OLD = 'v1';
    const page1SrcNew = `template.jpg?${VERSION_NEW}`;
    const page2SrcNew = `template2.jpg?${VERSION_NEW}`;
    const page1SrcOld = `template_old.jpg?${VERSION_OLD}`;
    const page2SrcOld = `template2_old.jpg?${VERSION_OLD}`;
    const defaultMapOld = {
        contract_no: { x: 2170, y: 447, width: 300, align: "right" },
        contract_date: { x: 2030, y: 447, width: 500, align: "right" },
        seller_name: { x: 1865, y: 822, width: 900, align: "right" },
        seller_id: { x: 1700, y: 939, width: 900, align: "right" },
        seller_phone: { x: 1881, y: 1062, width: 900, align: "right" },
        seller_address: { x: 1890, y: 1190, width: 900, align: "right" },
        buyer_name: { x: 810, y: 829, width: 880, align: "right" },
        buyer_id: { x: 627, y: 939, width: 900, align: "right" },
        buyer_phone: { x: 790, y: 1060, width: 900, align: "right" },
        buyer_address: { x: 800, y: 1177, width: 900, align: "right" },
        property_type: { x: 1880, y: 2140.2017833555, width: 1800, align: "right" },
        property_location: { x: 1880, y: 2258, width: 1800, align: "right" },
        property_area: { x: 1886, y: 2375, width: 1800, align: "right" },
        property_plot: { x: 1683, y: 2491, width: 720, align: "right" },
        property_boundaries: { x: 1893, y: 2611, width: 1000, align: "right" },
        total_amount: { x: 1433, y: 2862, width: 425, align: "right" },
        paid_amount: { x: 1870, y: 2967, width: 500, align: "right" },
        remaining_amount: { x: 1890, y: 3084, width: 1000, align: "right" },
        payment_date: { x: 1895, y: 3199, width: 1000, align: "right" },
        amount_text: { x: 956, y: 2862, width: 1000, align: "right" }
    };
    const defaultMapNew = {
        contract_no: { x: 2174, y: 561, width: 300, align: "right", fontSize: 2.9 },
        contract_date: { x: 2030, y: 469, width: 400, align: "right", fontSize: 3.5 },
        seller_name: { x: 1356, y: 905, width: 900, align: "left" },
        seller_id: { x: 1667, y: 1035, width: 900, align: "right" },
        seller_phone: { x: 1844, y: 1149, width: 900, align: "right" },
        seller_address: { x: 1888, y: 1255, width: 870, align: "right" },
        buyer_name: { x: 812, y: 904.9777176141528, width: 880, align: "right", fontSize: 1.4 },
        buyer_id: { x: 586, y: 1032, width: 600, align: "right" },
        buyer_phone: { x: 760, y: 1148, width: 900, align: "right" },
        buyer_address: { x: 798, y: 1258, width: 900, align: "right" },
        property_type: { x: 1850, y: 2185, width: 1200, align: "right" },
        property_location: { x: 1871, y: 2297, width: 1800, align: "right" },
        property_area: { x: 1860, y: 2423, width: 1800, align: "right" },
        property_plot: { x: 1675, y: 2540, width: 720, align: "right" },
        property_boundaries: { x: 1837, y: 2655, width: 1000, align: "right" },
        total_amount: { x: 1440, y: 2900, width: 417, align: "right" },
        paid_amount: { x: 1865, y: 3005, width: 500, align: "right" },
        remaining_amount: { x: 1868, y: 3125, width: 1000, align: "right" },
        payment_date: { x: 1430, y: 3244, width: 1500, align: "right", fontSize: 1.5 },
        amount_text: { x: 1024, y: 2904, width: 804, align: "right", fontSize: 1.4 },
        paid_amount_text: { x: 1005, y: 3000, width: 800, align: "right", fontSize: 1.4 }
        ,
        remaining_amount_text: { x: 1005, y: 3125, width: 800, align: "right", fontSize: 1.4 },
        clause3: { x: 1880, y: 3350, width: 1800, align: "right" }
    };
    const defaultMapPage2Old = {
        clause4: { x: 2050, y: 1100, width: 2000, align: "right" },
        clause6: { x: 2050, y: 2050, width: 2000, align: "right" },
        notes: { x: 2100, y: 3175, width: 1800, align: "right" },
        contract_no: { x: 2170, y: 447, width: 300, align: "right" },
        contract_date: { x: 2030, y: 447, width: 500, align: "right" },
        seller_name: { x: 1865, y: 822, width: 900, align: "right" },
        seller_id: { x: 1700, y: 939, width: 900, align: "right" },
        seller_phone: { x: 1881, y: 1062, width: 900, align: "right" },
        seller_address: { x: 1890, y: 1190, width: 900, align: "right" },
        buyer_name: { x: 810, y: 829, width: 880, align: "right" },
        buyer_id: { x: 627, y: 939, width: 900, align: "right" },
        buyer_phone: { x: 790, y: 1060, width: 900, align: "right" },
        buyer_address: { x: 800, y: 1177, width: 900, align: "right" },
        property_type: { x: 1880, y: 2140.2017833555, width: 1800, align: "right" },
        property_location: { x: 1880, y: 2258, width: 1800, align: "right" },
        property_area: { x: 1886, y: 2375, width: 1800, align: "right" },
        property_plot: { x: 1683, y: 2491, width: 720, align: "right" },
        property_boundaries: { x: 1893, y: 2611, width: 1000, align: "right" },
        total_amount: { x: 1433, y: 2862, width: 425, align: "right" },
        paid_amount: { x: 1870, y: 2967, width: 500, align: "right" },
        remaining_amount: { x: 1890, y: 3084, width: 1000, align: "right" },
        payment_date: { x: 1895, y: 3199, width: 1000, align: "right" },
        amount_text: { x: 956, y: 2862, width: 1000, align: "right" }
    };
    const defaultMapPage2New = {
        clause4: { x: 1380, y: 855, width: 400, align: "right", fontSize: 0 },
        clause6: { x: 1255, y: 1340, width: 500, align: "right" },
        notes: { x: 2300, y: 2500, width: 2000, align: "right" },
        note_1: { x: 2100, y: 2800, width: 1800, align: "right" },
        note_2: { x: 2100, y: 3000, width: 1800, align: "right" },
        contract_no: { x: 2105, y: 540, width: 300, align: "right" },
        contract_date: { x: 1871, y: 440, width: 500, align: "right" },
        witness_1: { x: 1888, y: 3350, width: 900, align: "right" },
        witness_2: { x: 798, y: 3350, width: 900, align: "right" },
        
        property_type: { x: 1850, y: 2185, width: 1200, align: "right" },
        property_location: { x: 1871, y: 2297, width: 1800, align: "right" },
        property_area: { x: 1860, y: 2423, width: 1800, align: "right" },
        property_plot: { x: 1675, y: 2540, width: 720, align: "right" },
        property_boundaries: { x: 1837, y: 2655, width: 1000, align: "right" },
        total_amount: { x: 1440, y: 2900, width: 417, align: "right" },
        paid_amount: { x: 1865, y: 3005, width: 500, align: "right" },
        remaining_amount: { x: 1868, y: 3125, width: 1000, align: "right" },
        payment_date: { x: 1865, y: 3245, width: 1000, align: "right" },
        amount_text: { x: 1005, y: 2900, width: 800, align: "right" }
    };
    const PAGE2_ALLOW = new Set(['clause4','clause6','notes','note_1','note_2','witness_1','witness_2']);
    const [selectedContract, setSelectedContract] = useState('new');
    const [fieldMap, setFieldMap] = useState(defaultMapNew);
    const [fieldMap2, setFieldMap2] = useState(defaultMapPage2New);
    const [fontScale, setFontScale] = useState(2.2);
    const [calibrate, setCalibrate] = useState(false);
    const [selectedField, setSelectedField] = useState(null);
    const [showAdminModal, setShowAdminModal] = useState(false);
    const [adminInput, setAdminInput] = useState('');
    const [adminMsg, setAdminMsg] = useState('');
    const [pendingAdminAction, setPendingAdminAction] = useState(null);
    const requireAdmin = (action) => {
        const act = action || {};
        if (act.type === 'toggle_calibrate') {
            setCalibrate(c => !c);
        } else if (act.type === 'set_font') {
            const v = Number(act.value || fontScale);
            setFontScale(Math.max(0.6, v));
        }
        setPendingAdminAction(null);
    };
    const [templates, setTemplates] = useState([]);
    const [showAddTpl, setShowAddTpl] = useState(false);
    const [tplName, setTplName] = useState('');
    const [tplP1, setTplP1] = useState(null);
    const [tplP2, setTplP2] = useState(null);
    const [gridEnabled, setGridEnabled] = useState(false);
    const [hideOverlays, setHideOverlays] = useState(false);
    const [gridSize, setGridSize] = useState(20);
    const [arrowStep, setArrowStep] = useState(5);
    const [lockAxis, setLockAxis] = useState(null);
    const [selectedFields, setSelectedFields] = useState([]);
    const [hiddenFields, setHiddenFields] = useState({});
    const [undoStack, setUndoStack] = useState([]);
    const [redoStack, setRedoStack] = useState([]);
    const [copyBuffer, setCopyBuffer] = useState(null);
    const [marginX, setMarginX] = useState(0);
    const [marginY, setMarginY] = useState(0);
    const [autoSyncCloud, setAutoSyncCloud] = useState(false);
    const [savedVersions, setSavedVersions] = useState([]);
    const [darkMode, setDarkMode] = useState((typeof localStorage !== 'undefined' ? localStorage.getItem('romaDark') === '1' : false));
    useEffect(() => {
        try {
            const el = document.documentElement;
            if (darkMode) el.classList.add('dark');
            else el.classList.remove('dark');
            localStorage.setItem('romaDark', darkMode ? '1' : '0');
        } catch {}
    }, [darkMode]);

    const computeCurrentNo = () => {
        const baseKey = `romaContractNo`;
        const typeKey = `romaContractNo_${selectedContract || 'default'}`;
        const storedBase = Number(localStorage.getItem(baseKey) || 0);
        const storedType = Number(localStorage.getItem(typeKey) || 0);
        const stored = Math.max(
            !isNaN(storedBase) ? storedBase : 0,
            !isNaN(storedType) ? storedType : 0
        );
        if (stored > 0) return stored;
        const typed = Number(formData.contract_no || 0);
        if (!isNaN(typed) && typed > 0) return typed;
        return 4;
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        let newFormData = { ...formData, [name]: value };

        // Helper to update text field from number field
        const updateTextFromNumber = (numVal, textFieldName) => {
            const num = parseInt(numVal.replace(/,/g, ''), 10);
            if (!isNaN(num) && typeof window.tafqit === 'function') {
                const text = window.tafqit(num) + ' دينار عراقي';
                // alert('Converting: ' + num + ' -> ' + text);
                newFormData[textFieldName] = text;
            } else if (numVal === '') {
                newFormData[textFieldName] = '';
            } else if (typeof window.tafqit !== 'function') {
                alert('خطأ: كود التفقيط غير محمل');
            }
        };

        if (name === 'total_amount') {
            updateTextFromNumber(value, 'amount_text');
        } else if (name === 'paid_amount') {
            updateTextFromNumber(value, 'paid_amount_text');
        } else if (name === 'remaining_amount') {
            updateTextFromNumber(value, 'remaining_amount_text');
        }

        setFormData(newFormData);
    };
    const handleAddInstallment = () => {
        setFormData(fd => ({
            ...fd,
            installments: [...(fd.installments || []), { amount: "", date: "" }]
        }));
    };
    const handleRemoveInstallment = (idx) => {
        setFormData(fd => {
            const arr = [...(fd.installments || [])];
            arr.splice(idx, 1);
            return { ...fd, installments: arr };
        });
    };
    const handleInstallmentChange = (idx, key, value) => {
        setFormData(fd => {
            const arr = [...(fd.installments || [])];
            if (!arr[idx]) arr[idx] = { amount: "", date: "" };
            arr[idx] = { ...arr[idx], [key]: value };
            return { ...fd, installments: arr };
        });
    };

    const logEvent = async (type, info = {}) => {
        const now = new Date();
        const ym = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
        const key = `romaLogs_${ym}`;
        const logs = JSON.parse(localStorage.getItem(key) || '[]');
        logs.push({ ts: now.toISOString(), user: currentUser || 'unknown', type, info });
        localStorage.setItem(key, JSON.stringify(logs));
        try {
            const db = await ensureFirebase();
            await db.collection('logs').add({ ts: now.toISOString(), user: currentUser || 'unknown', type, info, ym });
        } catch {
            queueOp({ kind: 'log', data: { ts: now.toISOString(), user: currentUser || 'unknown', type, info, ym } });
        }
    };
    const saveContractCloud = async (number) => {
        try {
            const db = await ensureFirebase();
            const now = new Date();
            const ym = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
            const payload = {
                ts: new Date().toISOString(),
                user: currentUser || 'unknown',
                contract_type: selectedContract,
                contract_no: number,
                data: formData
            };
            await db.collection('contracts').add(payload);
            await db.collection('contracts_paths').doc(ym).collection('items').add(payload);
        } catch {
            const now = new Date();
            const ym = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
            const payload = {
                ts: new Date().toISOString(),
                user: currentUser || 'unknown',
                contract_type: selectedContract,
                contract_no: number,
                data: formData
            };
            queueOp({ kind: 'contract', data: payload, ym });
        }
    };
    const saveContractCloudWithThumb = async (number, thumb) => {
        try {
            const db = await ensureFirebase();
            const now = new Date();
            const ym = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
            const payload = {
                ts: new Date().toISOString(),
                user: currentUser || 'unknown',
                contract_type: selectedContract,
                contract_no: number,
                data: formData,
                thumb: thumb || null
            };
            await db.collection('contracts').add(payload);
            await db.collection('contracts_paths').doc(ym).collection('items').add(payload);
            try {
                const key = `romaArchive_${ym}`;
                const arr = JSON.parse(localStorage.getItem(key) || '[]');
                arr.push({ id: `local-${Date.now()}`, ...payload });
                localStorage.setItem(key, JSON.stringify(arr));
            } catch {}
        } catch {
            const now = new Date();
            const ym = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
            const payload = {
                ts: new Date().toISOString(),
                user: currentUser || 'unknown',
                contract_type: selectedContract,
                contract_no: number,
                data: formData,
                thumb: thumb || null
            };
            queueOp({ kind: 'contract', data: payload, ym });
            try {
                const key = `romaArchive_${ym}`;
                const arr = JSON.parse(localStorage.getItem(key) || '[]');
                arr.push({ id: `local-${Date.now()}`, ...payload });
                localStorage.setItem(key, JSON.stringify(arr));
            } catch {}
        }
    };
    const createThumb = (pngDataUrl) => new Promise((resolve) => {
        if (!pngDataUrl) { resolve(null); return; }
        const img = new Image();
        img.onload = () => {
            const maxW = 512;
            const scale = Math.min(1, maxW / img.width);
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const out = canvas.toDataURL('image/jpeg', 0.6);
            resolve(out);
        };
        img.src = pngDataUrl;
    });
    const getNextContractNo = async (type) => {
        try {
            const db = await ensureFirebase();
            const ref = db.collection('counters').doc(type || 'default');
            const current = await db.runTransaction(async (t) => {
                const snap = await t.get(ref);
                let v = 4;
                if (snap.exists) {
                    const nv = Number((snap.data() && snap.data().next) || 4);
                    v = isNaN(nv) ? 4 : nv;
                }
                t.set(ref, { next: v + 1, updated_at: new Date().toISOString() }, { merge: true });
                return v;
            });
            return current;
        } catch {
            return computeCurrentNo();
        }
    };
    const fileToDataUrl = (file) => new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(new Error('failed'));
        r.readAsDataURL(file);
    });
    const addTemplate = async () => {
        if (!tplName || !tplP1 || !tplP2) return;
        
        const processInput = async (val, pageNum = 1) => {
            if (typeof val === 'string') return val;
            if (val.type === 'application/pdf') {
                return await pdfToImage(val, pageNum);
            }
            return await fileToDataUrl(val);
        };

        const p1 = await processInput(tplP1, 1);
        const p2 = await processInput(tplP2, 1);
        
        const next = [...templates.filter(t => t.name !== tplName), { name: tplName, page1: p1, page2: p2 }];
        setTemplates(next);
        localStorage.setItem('romaCustomTemplates', JSON.stringify(next));
        setSelectedContract(tplName);
        setShowAddTpl(false);
        setTplName('');
        setTplP1(null);
        setTplP2(null);
        setFieldMap(defaultMapNew);
        setFieldMap2(defaultMapPage2New);
    };
    const removeTemplate = (name) => {
        const next = templates.filter(t => t.name !== name);
        setTemplates(next);
        localStorage.setItem('romaCustomTemplates', JSON.stringify(next));
        if (selectedContract === name) {
            setSelectedContract('new');
            setFieldMap(defaultMapNew);
            setFieldMap2(defaultMapPage2New);
        }
    };
    const abortRef = React.useRef(false);
    useEffect(() => {
        if (mobileTab !== 'archive') return;
        const tick = async () => { try { await fetchMonthlyReports(); } catch {} };
        tick();
        const id = setInterval(tick, 10000);
        return () => clearInterval(id);
    }, [mobileTab, reportsMonth, online]);
    const exportArchivedPDF = async (item) => {
        try {
            await ensureJsPDF();
            setLoading(true);
            abortRef.current = false;
            const prevSel = selectedPage;
            const prevMobileTab = mobileTab;
            if (item && item.contract_type) setSelectedContract(item.contract_type);
            if (item && item.data) setFormData(item.data);
            if (prevMobileTab !== 'preview') {
                setMobileTab('preview');
                await new Promise(r => requestAnimationFrame(r));
            }
            let quality = 2;
            if (window.devicePixelRatio && window.devicePixelRatio > 1.5) quality = 3;
            const imgs = [];
            const prevShowFrame = showFrame;
            setShowFrame(false);
            await new Promise(r => setTimeout(r, 100));
            for (const p of [1,2]) {
                setHideOverlays(true);
                await ensureRendered(p);
                if (abortRef.current) { setSelectedPage(prevSel); return; }
                setHideOverlays(false);
                await ensureOverlaysReady(p);
                try {
                    const dataUrl = await htmlToImage.toPng(previewRef.current, { 
                        quality: 0.99, 
                        pixelRatio: quality,
                        filter: (node) => !(node.classList && node.classList.contains('no-capture'))
                    });
                    imgs.push(dataUrl);
                } catch (imgErr) {
                    throw new Error(`فشل تحويل الصفحة ${p} إلى صورة: ${imgErr.message}`);
                }
            }
            setShowFrame(prevShowFrame);
            setSelectedPage(prevSel);
            if (prevMobileTab !== 'preview') {
                setMobileTab(prevMobileTab);
            }
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const pageW = doc.internal.pageSize.getWidth();
            const pageH = doc.internal.pageSize.getHeight();
            imgs.forEach((img, idx) => {
                if (idx > 0) doc.addPage();
                doc.addImage(img, 'PNG', 0, 0, pageW, pageH, undefined, 'FAST');
            });
            setLoading(false);
            await new Promise(r => requestAnimationFrame(r));
            const fname = `contract-${(item && item.contract_no) || computeCurrentNo()}.pdf`;
            await saveOrSharePDF(doc, fname);
        } catch (e) {
            alert('تعذر تنزيل PDF من الأرشيف: ' + (e?.message || 'خطأ غير معروف'));
        } finally {
            setLoading(false);
        }
    };
    const handleDownload = async () => {
        try {
            await ensureJsPDF();
            await evaluateAlerts();
            if (!validateBeforePrint()) return;
            setLoading(true);
            abortRef.current = false;
            const prevSel = selectedPage;
            const prevMobileTab = mobileTab;
            if (prevMobileTab !== 'preview') {
                setMobileTab('preview');
                await new Promise(r => requestAnimationFrame(r));
            }
            let preNo = computeCurrentNo();
            if (!formData.manual_contract_no) {
                preNo = await getNextContractNo(selectedContract);
                setFormData(fd => ({ ...fd, contract_no: String(preNo) }));
            }
            await new Promise(r => setTimeout(r, 50));
            let quality = 2;
            if (window.devicePixelRatio && window.devicePixelRatio > 1.5) quality = 3;
            
            // Generate QR
            let qrDataUrl = null;
            if (formData.qr_enabled && window.QRCode) {
                 const d = document.createElement('div');
                 new window.QRCode(d, {
                     text: (formData.qr_text && formData.qr_text.trim().length > 0)
                        ? formData.qr_text
                        : `Contract No: ${preNo}\nDate: ${formData.contract_date || new Date().toLocaleDateString()}\nTotal: ${formData.total_amount}`,
                     width: 128,
                     height: 128,
                     correctLevel: window.QRCode.CorrectLevel.L
                 });
                 await new Promise(r => setTimeout(r, 200));
                 const cvs = d.querySelector('canvas');
                 if (cvs) qrDataUrl = cvs.toDataURL();
                 else {
                    const img = d.querySelector('img');
                    if (img && img.src) qrDataUrl = img.src;
                 }
            }

            const imgs = [];
            const prevShowFrame = showFrame;
            setShowFrame(false);
            await new Promise(r => setTimeout(r, 100));
            for (const p of [1,2]) {
                setHideOverlays(true);
                await ensureRendered(p);
                if (abortRef.current) { setSelectedPage(prevSel); return; }
                setHideOverlays(false);
                await ensureOverlaysReady(p);
                try {
                    const dataUrl = await htmlToImage.toPng(previewRef.current, { 
                        quality: 0.99, 
                        pixelRatio: quality,
                        filter: (node) => !(node.classList && node.classList.contains('no-capture'))
                    });
                    imgs.push(dataUrl);
                } catch (imgErr) {
                    throw new Error(`فشل تحويل الصفحة ${p} إلى صورة: ${imgErr.message}`);
                }
            }
            setShowFrame(prevShowFrame);
            setSelectedPage(prevSel);
            if (prevMobileTab !== 'preview') {
                setMobileTab(prevMobileTab);
            }
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const pageW = doc.internal.pageSize.getWidth();
            const pageH = doc.internal.pageSize.getHeight();
            imgs.forEach((img, idx) => {
                if (idx > 0) doc.addPage();
                doc.addImage(img, 'PNG', 0, 0, pageW, pageH, undefined, 'FAST');
                if (idx === 0 && qrDataUrl) {
                    doc.addImage(qrDataUrl, 'PNG', 15, 15, 25, 25);
                }
            });
            setLoading(false);
            await new Promise(r => requestAnimationFrame(r));
            await saveOrSharePDF(doc, `contract-${preNo}.pdf`);
            const key = `romaContractNo_${selectedContract || 'default'}`;
            if (!formData.manual_contract_no) {
                const next = preNo + 1;
                localStorage.setItem(key, String(next));
                localStorage.setItem('romaContractNo', String(next));
                setFormData(fd => ({ ...fd, contract_no: String(next) }));
            }
            let thumb = null;
            try { thumb = await createThumb(imgs[0]); } catch {}
            await saveContractCloudWithThumb(preNo, thumb);
            await logEvent('print_pdf', { contract_type: selectedContract, number: preNo });
            try { await fetchMonthlyReports(); } catch {}
        } catch (error) {
            console.error(error);
            alert('حدث خطأ أثناء إنشاء PDF: ' + (error?.message || 'غير معروف'));
        } finally {
            setLoading(false);
        }
    };
    const handleExportPDF = async () => {
        try {
            await ensureJsPDF();
            await evaluateAlerts();
            if (!validateBeforePrint()) return;
            setLoading(true);
            abortRef.current = false;
            const prevSel = selectedPage;
            const prevMobileTab = mobileTab;
            if (prevMobileTab !== 'preview') {
                setMobileTab('preview');
                await new Promise(r => requestAnimationFrame(r));
            }
            let preNo = computeCurrentNo();
            if (!formData.manual_contract_no) {
                preNo = await getNextContractNo(selectedContract);
                setFormData(fd => ({ ...fd, contract_no: String(preNo) }));
            }
            await new Promise(r => setTimeout(r, 50));
            let quality = 2;
            if (window.devicePixelRatio && window.devicePixelRatio > 1.5) quality = 3;
            const imgs = [];
            const prevShowFrame = showFrame;
            setShowFrame(false);
            await new Promise(r => setTimeout(r, 100));
            for (const p of [1,2]) {
                setHideOverlays(true);
                await ensureRendered(p);
                if (abortRef.current) { setSelectedPage(prevSel); return; }
                setHideOverlays(false);
                await ensureOverlaysReady(p);
                try {
                    const dataUrl = await htmlToImage.toPng(previewRef.current, { 
                        quality: 0.99, 
                        pixelRatio: quality,
                        filter: (node) => !(node.classList && node.classList.contains('no-capture'))
                    });
                    imgs.push(dataUrl);
                } catch (imgErr) {
                    throw new Error(`فشل تحويل الصفحة ${p} إلى صورة: ${imgErr.message}`);
                }
            }
            setShowFrame(prevShowFrame);
            setSelectedPage(prevSel);
            if (prevMobileTab !== 'preview') {
                setMobileTab(prevMobileTab);
            }
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const pageW = doc.internal.pageSize.getWidth();
            const pageH = doc.internal.pageSize.getHeight();
            imgs.forEach((img, idx) => {
                if (idx > 0) doc.addPage();
                doc.addImage(img, 'PNG', 0, 0, pageW, pageH, undefined, 'FAST');
            });
            setLoading(false);
            await new Promise(r => requestAnimationFrame(r));
            await saveOrSharePDF(doc, `contract-${preNo}.pdf`);
            const key = `romaContractNo_${selectedContract || 'default'}`;
            if (!formData.manual_contract_no) {
                const next = preNo + 1;
                localStorage.setItem(key, String(next));
                localStorage.setItem('romaContractNo', String(next));
                setFormData(fd => ({ ...fd, contract_no: String(next) }));
            }
            let thumb = null;
            try { thumb = await createThumb(imgs[0]); } catch {}
            await saveContractCloudWithThumb(preNo, thumb);
            await logEvent('print_pdf', { contract_type: selectedContract, number: preNo });
            try { await fetchMonthlyReports(); } catch {}
        } catch (e) {
            alert('تعذر إنشاء PDF: ' + (e?.message || 'خطأ غير معروف'));
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        const onKey = (e) => {
            if (loading) return;
            if (showAdminModal) return;
            const k = (e.key || '').toLowerCase();
            if (e.ctrlKey && e.shiftKey && k === 'p') {
                e.preventDefault();
                handleDownload();
            } else if (e.ctrlKey && e.shiftKey && k === 'e') {
                e.preventDefault();
                handleExportPDF();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [loading, showAdminModal]);

    const getStyle = (x, y, width = 800, align = 'right', fs = 10, containerW = 1000) => {
        const imgW = 2480;
        const imgH = 3508;
        const xAdj = x + marginX;
        const yAdj = y + marginY;
        
        const style = {
            position: 'absolute',
            top: `${(yAdj / imgH) * 100}%`,
            width: `${(width / imgW) * 100}%`,
            transform: 'translateY(-50%)',
            fontSize: `${(fs / 100) * containerW}px`,
            fontWeight: 'bold',
            color: '#000000',
            whiteSpace: 'nowrap'
        };

        if (align === 'right') {
            style.right = `${((imgW - xAdj) / imgW) * 100}%`;
            style.textAlign = 'right';
        } else if (align === 'center') {
            style.left = `${(xAdj / imgW) * 100}%`;
            style.transform = 'translate(-50%, -50%)';
            style.textAlign = 'center';
        } else {
            style.left = `${(xAdj / imgW) * 100}%`;
            style.textAlign = 'left';
        }

        return style;
    };
    const snap = (v) => gridEnabled ? Math.round(v / gridSize) * gridSize : v;
    const pushHistory = () => {
        const snapshot = {
            page: selectedPage,
            fm1: fieldMap,
            fm2: fieldMap2
        };
        setUndoStack(st => [...st, snapshot]);
        setRedoStack([]);
    };
    const moveField = (dir, step) => {
        const names = selectedFields.length ? selectedFields : (selectedField ? [selectedField] : []);
        if (!names.length) return;
        const dx = dir === 'left' ? -step : dir === 'right' ? step : 0;
        const dy = dir === 'up' ? -step : dir === 'down' ? step : 0;
        pushHistory();
        if (selectedPage === 1) {
            setFieldMap(fm => {
                const next = { ...fm };
                for (const n of names) {
                    const cur = next[n];
                    if (!cur) continue;
                    const nx = lockAxis === 'y' ? cur.x : snap(cur.x + dx);
                    const ny = lockAxis === 'x' ? cur.y : snap(cur.y + dy);
                    next[n] = { ...cur, x: nx, y: ny };
                }
                return next;
            });
        } else {
            setFieldMap2(fm => {
                const next = { ...fm };
                for (const n of names) {
                    const cur = next[n];
                    if (!cur) continue;
                    const nx = lockAxis === 'y' ? cur.x : snap(cur.x + dx);
                    const ny = lockAxis === 'x' ? cur.y : snap(cur.y + dy);
                    next[n] = { ...cur, x: nx, y: ny };
                }
                return next;
            });
        }
    };
    const alignSelected = (pos) => {
        const names = selectedFields.length ? selectedFields : (selectedField ? [selectedField] : []);
        if (!names.length) return;
        pushHistory();
        if (selectedPage === 1) {
            setFieldMap(fm => {
                const next = { ...fm };
                for (const n of names) {
                    const cur = next[n];
                    if (!cur) continue;
                    next[n] = { ...cur, align: pos };
                }
                return next;
            });
        } else {
            setFieldMap2(fm => {
                const next = { ...fm };
                for (const n of names) {
                    const cur = next[n];
                    if (!cur) continue;
                    next[n] = { ...cur, align: pos };
                }
                return next;
            });
        }
    };
    const undo = () => {
        setUndoStack(st => {
            if (!st.length) return st;
            const last = st[st.length - 1];
            setRedoStack(rs => [...rs, { page: selectedPage, fm1: fieldMap, fm2: fieldMap2 }]);
            setFieldMap(last.fm1);
            setFieldMap2(last.fm2);
            return st.slice(0, -1);
        });
    };
    const redo = () => {
        setRedoStack(rs => {
            if (!rs.length) return rs;
            const last = rs[rs.length - 1];
            setUndoStack(st => [...st, { page: selectedPage, fm1: fieldMap, fm2: fieldMap2 }]);
            setFieldMap(last.fm1);
            setFieldMap2(last.fm2);
            return rs.slice(0, -1);
        });
    };
    const onOverlayMouseDown = (name, e) => {
        if (!calibrate || !previewRef.current) return;
        const rect = previewRef.current.getBoundingClientRect();
        const pxX = e.clientX - rect.left;
        const pxY = e.clientY - rect.top;
        const imgW = 2480;
        const imgH = 3508;
        let x = (pxX / rect.width) * imgW;
        let y = (pxY / rect.height) * imgH;
        x = snap(x);
        y = snap(y);
        pushHistory();
        if (selectedPage === 1) {
            setFieldMap({ ...fieldMap, [name]: { ...fieldMap[name], x, y } });
        } else {
            setFieldMap2({ ...fieldMap2, [name]: { ...fieldMap2[name], x, y } });
        }
        setSelectedField(name);
    };
    const draggingRef = useRef(null);
    const toImgCoords = (clientX, clientY) => {
        const rect = previewRef.current.getBoundingClientRect();
        const imgW = 2480;
        const imgH = 3508;
        const pxX = clientX - rect.left;
        const pxY = clientY - rect.top;
        return { x: (pxX / rect.width) * imgW, y: (pxY / rect.height) * imgH };
    };
    const onOverlayTouchStart = (name, e) => {
        if (!calibrate || !previewRef.current) return;
        const t = e.touches[0];
        const pos = toImgCoords(t.clientX, t.clientY);
        const nx = snap(pos.x);
        const ny = snap(pos.y);
        pushHistory();
        if (selectedPage === 1) {
            setFieldMap({ ...fieldMap, [name]: { ...fieldMap[name], x: nx, y: ny } });
        } else {
            setFieldMap2({ ...fieldMap2, [name]: { ...fieldMap2[name], x: nx, y: ny } });
        }
        setSelectedField(name);
        draggingRef.current = name;
    };
    const onOverlayTouchMove = (e) => {
        if (!calibrate || !previewRef.current || !draggingRef.current) return;
        const t = e.touches[0];
        const pos = toImgCoords(t.clientX, t.clientY);
        const name = draggingRef.current;
        if (selectedPage === 1) {
            setFieldMap(fm => {
                const cur = fm[name];
                const nx = lockAxis === 'y' ? cur.x : snap(pos.x);
                const ny = lockAxis === 'x' ? cur.y : snap(pos.y);
                return ({ ...fm, [name]: { ...cur, x: nx, y: ny } });
            });
        } else {
            setFieldMap2(fm => {
                const cur = fm[name];
                const nx = lockAxis === 'y' ? cur.x : snap(pos.x);
                const ny = lockAxis === 'x' ? cur.y : snap(pos.y);
                return ({ ...fm, [name]: { ...cur, x: nx, y: ny } });
            });
        }
        e.preventDefault();
    };
    const onOverlayTouchEnd = () => {
        draggingRef.current = null;
    };
    useEffect(() => {
        const saved1 = localStorage.getItem(`romaFieldMap_${selectedContract}`);
        if (saved1) {
            try { 
                const parsed = JSON.parse(saved1);
                delete parsed.witness_1;
                delete parsed.witness_2;
                setFieldMap({ ...defaultMapNew, ...parsed });
            } catch {}
        }
        const saved2 = localStorage.getItem(`romaFieldMap2_${selectedContract}`);
        if (saved2) {
            try { 
                const parsed2 = JSON.parse(saved2);
                setFieldMap2({ ...defaultMapPage2New, ...parsed2 });
            } catch {}
        }
        const baseKey = `romaContractNo`;
        const typeKey = `romaContractNo_${selectedContract || 'default'}`;
        const storedBase = Number(localStorage.getItem(baseKey) || 0);
        const storedType = Number(localStorage.getItem(typeKey) || 0);
        const stored = Math.max(
            !isNaN(storedBase) ? storedBase : 0,
            !isNaN(storedType) ? storedType : 0
        );
        if (stored > 0) {
            setFormData(fd => ({ ...fd, contract_no: String(stored) }));
        }
    }, [selectedContract]);
    useEffect(() => {
        try {
            localStorage.setItem(`romaFieldMap_${selectedContract}`, JSON.stringify(fieldMap));
        } catch {}
    }, [fieldMap, selectedContract]);
    useEffect(() => {
        try {
            localStorage.setItem(`romaFieldMap2_${selectedContract}`, JSON.stringify(fieldMap2));
        } catch {}
    }, [fieldMap2, selectedContract]);
    useEffect(() => {
        try {
            const saved = localStorage.getItem('romaCustomTemplates');
            if (saved) setTemplates(JSON.parse(saved));
        } catch {}
    }, []);
    useEffect(() => {
        if (!templates || templates.length === 0) return;
        const pick = (arr) => {
            const prefer = arr.find(t => {
                const n = (t.name || '').toLowerCase();
                return n.includes('gold') || n.includes('ذهبي') || n.includes('اسود') || n.includes('أسود') || n.includes('black');
            }) || arr[0];
            return prefer;
        };
        const chosen = pick(templates);
        if (selectedContract !== chosen.name) {
            setSelectedContract(chosen.name);
        }
        if (templates.length > 1) {
            const only = [chosen];
            setTemplates(only);
            try { localStorage.setItem('romaCustomTemplates', JSON.stringify(only)); } catch {}
        }
        try {
            const existingNo = localStorage.getItem('romaContractNo');
            if (!existingNo) localStorage.setItem('romaContractNo', '4');
        } catch {}
    }, [templates]);
    useEffect(() => {
        localStorage.setItem(`romaFieldMap_${selectedContract}`, JSON.stringify(fieldMap));
    }, [fieldMap, selectedContract]);
    useEffect(() => {
        localStorage.setItem(`romaFieldMap2_${selectedContract}`, JSON.stringify(fieldMap2));
    }, [fieldMap2, selectedContract]);
    useEffect(() => {
        const handler = (e) => {
            if (!selectedField || !calibrate) return;
            const step = e.shiftKey ? arrowStep * 5 : arrowStep;
            if (e.key === "ArrowLeft") moveField('left', step);
            else if (e.key === "ArrowRight") moveField('right', step);
            else if (e.key === "ArrowUp") moveField('up', step);
            else if (e.key === "ArrowDown") moveField('down', step);
        };
        window.addEventListener("keydown", handler);
        return () => window.removeEventListener("keydown", handler);
    }, [selectedField, calibrate, fieldMap, fieldMap2, selectedPage, arrowStep]);

    useEffect(() => {
        try {
            const saved = localStorage.getItem('romaHiddenFields');
            if (saved) {
                const parsed = JSON.parse(saved);
                setHiddenFields({ ...parsed, contract_no: false });
            }
        } catch {}
    }, []);
    useEffect(() => {
        localStorage.setItem('romaHiddenFields', JSON.stringify(hiddenFields));
    }, [hiddenFields]);

    const [mobileTab, setMobileTab] = useState('form');
    const [archiveSearch, setArchiveSearch] = useState('');
    const [archiveFilterUser, setArchiveFilterUser] = useState('');
    const [archiveFilterType, setArchiveFilterType] = useState('');
    const ArchiveView = () => {
        // فلترة موحدة: بحث نصي + فلتر المستخدم + فلتر النوع
        const q = archiveSearch.trim().toLowerCase();
        const filtered = reports.filter(r => {
            const okUser = !archiveFilterUser || r.user === archiveFilterUser;
            const okType = !archiveFilterType || r.contract_type === archiveFilterType;
            const okSearch = !q ||
                String(r.contract_no || '').includes(q) ||
                String(r.data?.seller_name || '').toLowerCase().includes(q) ||
                String(r.data?.buyer_name  || '').toLowerCase().includes(q) ||
                String(r.data?.property_type || '').toLowerCase().includes(q) ||
                String(r.data?.property_location || '').toLowerCase().includes(q);
            return okUser && okType && okSearch;
        });

        return (
            <div className="space-y-4">
                {/* شريط التحكم العلوي */}
                <div className="flex items-center gap-3 flex-wrap">
                    <input type="month" className="px-3 py-2 border rounded" value={reportsMonth}
                        onChange={(e) => setReportsMonth(e.target.value)} />
                    <button onClick={fetchMonthlyReports} className="px-3 py-2 bg-gold text-white rounded">
                        {loadingReports ? 'جاري التحميل...' : 'تحميل الأرشيف'}
                    </button>
                </div>

                {/* 🔍 حقل البحث النصي */}
                <div style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center'
                }}>
                    <span style={{
                        position: 'absolute',
                        right: '14px',
                        color: '#9ca3af',
                        pointerEvents: 'none',
                        fontSize: '16px'
                    }}>🔍</span>
                    <input
                        type="text"
                        placeholder="ابحث بالاسم أو رقم العقد أو نوع العقار..."
                        value={archiveSearch}
                        onChange={(e) => setArchiveSearch(e.target.value)}
                        style={{
                            width: '100%',
                            padding: '10px 42px 10px 14px',
                            fontSize: '14px',
                            border: '2px solid #e5e7eb',
                            borderRadius: '10px',
                            outline: 'none',
                            transition: 'border-color 0.2s, box-shadow 0.2s',
                            backgroundColor: '#f9fafb'
                        }}
                        onFocus={(e) => {
                            e.target.style.borderColor = '#d4af37';
                            e.target.style.boxShadow = '0 0 0 3px rgba(212,175,55,0.15)';
                            e.target.style.backgroundColor = '#fff';
                        }}
                        onBlur={(e) => {
                            e.target.style.borderColor = '#e5e7eb';
                            e.target.style.boxShadow = 'none';
                            e.target.style.backgroundColor = '#f9fafb';
                        }}
                    />
                    {archiveSearch && (
                        <button
                            onClick={() => setArchiveSearch('')}
                            style={{
                                position: 'absolute',
                                left: '10px',
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                color: '#9ca3af',
                                fontSize: '18px',
                                lineHeight: '1',
                                padding: '2px 6px',
                                borderRadius: '50%'
                            }}
                            title="مسح البحث"
                        >×</button>
                    )}
                </div>

                {/* فلاتر المستخدم والنوع */}
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                        <label className="text-xs text-gray-600">المستخدم</label>
                        <select className="px-3 py-2 border rounded text-sm" value={archiveFilterUser}
                            onChange={(e) => setArchiveFilterUser(e.target.value)}>
                            <option value="">الكل</option>
                            {Array.from(new Set(reports.map(r => r.user).filter(Boolean))).map(u => (
                                <option key={u} value={u}>{u}</option>
                            ))}
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <label className="text-xs text-gray-600">النوع</label>
                        <select className="px-3 py-2 border rounded text-sm" value={archiveFilterType}
                            onChange={(e) => setArchiveFilterType(e.target.value)}>
                            <option value="">الكل</option>
                            {Array.from(new Set(reports.map(r => r.contract_type).filter(Boolean))).map(t => (
                                <option key={t} value={t}>{t}</option>
                            ))}
                        </select>
                    </div>
                    <button
                        className="px-3 py-2 bg-gray-200 rounded text-sm"
                        onClick={() => { setArchiveFilterUser(''); setArchiveFilterType(''); setArchiveSearch(''); }}
                    >
                        مسح الفلاتر
                    </button>
                    {/* عداد النتائج */}
                    <span style={{ marginRight: 'auto', fontSize: '13px', color: '#6b7280' }}>
                        {filtered.length} / {reports.length} عقد
                    </span>
                </div>

                {/* بطاقات العقود */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filtered.map((r) => (
                        <div key={r.id} className="border rounded-lg overflow-hidden shadow-sm bg-white"
                            style={{ transition: 'box-shadow 0.2s' }}
                            onMouseEnter={(e) => e.currentTarget.style.boxShadow = '0 4px 16px rgba(212,175,55,0.2)'}
                            onMouseLeave={(e) => e.currentTarget.style.boxShadow = ''}
                        >
                            {r.thumb ? (
                                <img src={r.thumb} alt="thumb" className="w-full h-48 object-cover bg-gray-100" />
                            ) : (
                                <div className="w-full h-48 bg-gray-100 flex items-center justify-center text-gray-400">لا توجد صورة</div>
                            )}
                            <div className="p-3 space-y-1 text-sm">
                                <div className="text-gray-600">{r.ts}</div>
                                <div className="font-bold">عقد رقم: {r.contract_no}</div>
                                {r.data?.seller_name && <div className="text-gray-700">البائع: {r.data.seller_name}</div>}
                                {r.data?.buyer_name  && <div className="text-gray-700">المشتري: {r.data.buyer_name}</div>}
                                <div className="text-gray-700">النوع: {r.contract_type}</div>
                                <div className="mt-2 flex gap-2">
                                    <button
                                        className="px-3 py-1 bg-gray-200 rounded"
                                        onClick={() => {
                                            if (r.data) setFormData(r.data);
                                            if (r.contract_type) setSelectedContract(r.contract_type);
                                            setSelectedPage(1);
                                            setMobileTab('preview');
                                        }}
                                    >
                                        عرض
                                    </button>
                                    <button
                                        className="px-3 py-1 bg-gold text-white rounded"
                                        onClick={() => exportArchivedPDF(r)}
                                    >
                                        تنزيل PDF
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                    {filtered.length === 0 && !loadingReports && (
                        <div style={{
                            gridColumn: '1 / -1',
                            padding: '40px',
                            textAlign: 'center',
                            color: '#9ca3af'
                        }}>
                            {q || archiveFilterUser || archiveFilterType
                                ? `🔍 لا توجد نتائج تطابق "${archiveSearch || archiveFilterUser || archiveFilterType}"`
                                : 'لا توجد عقود في الفترة المحددة'}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="flex flex-col md:flex-row-reverse h-screen overflow-hidden relative">
            <div className={`w-full md:w-1/3 bg-white border-b md:border-b-0 md:border-l border-gray-200 overflow-y-auto p-4 md:p-6 shadow-xl z-10 md:h-full ${mobileTab === 'form' ? 'block h-[calc(100vh-60px)]' : 'hidden md:block'}`}>
                <div className="mb-4 flex items-center gap-3">
                    <img src="Logo.png" alt="Logo" className="h-10 w-10 rounded" />
                    <div>
                        <h1 className="text-2xl md:text-3xl font-extrabold text-gold mb-1">عقارات روما</h1>
                        <p className="text-gray-500 text-sm md:text-base">نظام إدارة العقود المتطور</p>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                        <span className="px-2 py-1 rounded bg-gold text-white text-xs">v{appVersion}</span>
                        <button
                            className={`px-2 py-1 rounded text-xs ${mobileTab==='form' ? 'bg-gold text-white' : 'bg-gray-200'}`}
                            onClick={()=>setMobileTab('form')}
                        >
                            البيانات
                        </button>
                        <button
                            className={`px-2 py-1 rounded text-xs ${mobileTab==='archive' ? 'bg-gold text-white' : 'bg-gray-200'}`}
                            onClick={()=>setMobileTab('archive')}
                        >
                            الأرشيف
                        </button>
                    </div>
                </div>
                {!online && (
                    <div className="mb-3 px-3 py-2 rounded border bg-yellow-50 text-yellow-800 text-sm">
                        لا يوجد اتصال بالإنترنت حاليًا. تعمل الميزات الأساسية، وسيتم المزامنة لاحقًا.
                    </div>
                )}
                {mobileTab === 'archive' && <ArchiveView />}
                <div className={`sticky top-0 bg-white z-20 mb-6 border-b pb-3 ${mobileTab==='archive'?'hidden':''}`}>
                    <div className="flex flex-wrap items-center gap-2">
                        <button className={`px-3 py-2 rounded text-sm ${selectedPage===1?'bg-gold text-white':'bg-gray-200'}`} onClick={()=>{setSelectedPage(1); setSelectedField(null);}}>الصفحة 1</button>
                        <button className={`px-3 py-2 rounded text-sm ${selectedPage===2?'bg-gold text-white':'bg-gray-200'}`} onClick={()=>{setSelectedPage(2); setSelectedField(null);}}>الصفحة 2</button>
                        <div className="ml-auto flex flex-wrap items-center gap-2">
                            <button className="px-3 py-2 rounded bg-gradient-to-l from-gold to-gold-dark text-white text-sm shadow" onClick={handleDownload}>طباعة PDF</button>
                            <button className="px-3 py-2 rounded bg-gray-800 hover:bg-black text-white text-sm shadow" onClick={handleExportPDF}>تصدير PDF</button>
                            <button className="px-3 py-2 rounded bg-gray-200 text-sm" onClick={()=>setMobileTab('archive')}>الأرشيف</button>
                            <button className="px-3 py-2 rounded bg-gray-200 text-sm" onClick={()=>{ resetFormData(); setSelectedPage(1); }}>جديد</button>
                            <button className="px-3 py-2 rounded bg-gray-200 text-sm" onClick={loadLastContract}>نسخ</button>
                            <button className="px-3 py-2 rounded bg-gray-200 text-sm" onClick={saveDraft}>حفظ مسودة</button>
                            <button className="px-3 py-2 rounded bg-gray-200 text-sm" onClick={loadDraft}>استرجاع مسودة</button>
                            {/* <button className="px-3 py-2 rounded bg-gradient-to-l from-gold to-gold-dark text-white text-sm" onClick={()=>setShowSettings(true)}>الإعدادات</button> */}
                            <button className="px-3 py-2 rounded bg-gradient-to-l from-gold to-gold-dark text-white text-sm" onClick={()=>setShowAbout(true)}>حول التطبيق</button>
                            <button className="px-3 py-2 rounded bg-red-500 text-white text-sm" onClick={()=>onLogout && onLogout()}>خروج</button>
                        </div>
                    </div>
                    {notices.length > 0 && (
                        <div className="mt-3 space-y-2">
                            {notices.map(n => (
                                <div key={n.id} className="px-3 py-2 bg-yellow-100 text-yellow-800 rounded border border-yellow-200 text-sm">
                                    {n.text}
                                </div>
                            ))}
                            <div className="flex justify-end">
                                <button className="px-2 py-1 text-xs bg-gray-200 rounded" onClick={()=>setNotices([])}>مسح التنبيهات</button>
                            </div>
                        </div>
                    )}
                </div>

                <div className={`space-y-6 md:space-y-8 pb-20 md:pb-0 ${mobileTab==='archive'?'hidden':''}`}>
                    <Section title="ضبط الإحداثيات">
                        <div className="flex flex-wrap gap-2 mb-3">
                            <button onClick={() => requireAdmin({ type: 'toggle_calibrate' })} className={`px-3 py-2 rounded text-white text-sm ${calibrate ? 'bg-red-500' : 'bg-gold'}`}>{calibrate ? 'إيقاف' : 'تشغيل الضبط'}</button>
                            <button onClick={() => {
                                if (selectedContract==='new') setFieldMap(defaultMapNew);
                                else setFieldMap(defaultMapOld);
                            }} className="px-3 py-2 rounded bg-gray-200 text-sm">إعادة الافتراضي</button>
                            <button onClick={() => navigator.clipboard.writeText(JSON.stringify(fieldMap, null, 2))} className="px-3 py-2 rounded bg-gray-200 text-sm">نسخ JSON</button>
                            <button onClick={mergeDefaults} className="px-3 py-2 rounded bg-gray-200 text-sm">تحديث الحقول الجديدة</button>
                            <div className="flex items-center gap-2">
                                <label className="text-xs">حجم الخط</label>
                                <input type="number" className="w-20 px-2 py-1 border rounded text-sm" value={fontScale} onChange={(e)=>{ const v = Math.max(0.6, Number(e.target.value||2.2)); requireAdmin({ type: 'set_font', value: v }); }} />
                            </div>
                            <div className="flex items-center gap-2">
                                <button className="px-3 py-2 rounded bg-gray-200 text-sm" onClick={undo}>تراجع</button>
                                <button className="px-3 py-2 rounded bg-gray-200 text-sm" onClick={redo}>إعادة</button>
                            </div>
                        </div>
                        {calibrate && (
                            <div className="text-xs text-gray-600">اسحب النص مباشرة على الصورة لتحديد مكانه. اللمس يعمل على الهاتف.</div>
                        )}
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                            
                            <div className="flex items-end gap-2">
                                <button className="px-3 py-2 rounded bg-gray-800 text-white text-sm flex-1" onClick={async ()=>{
                                    try {
                                        const db = await ensureFirebase();
                                        await db.collection('fieldmaps').doc(selectedContract).set({ page1: fieldMap, page2: fieldMap2, ts: new Date().toISOString() });
                                        addNotice('تم حفظ الإحداثيات على السحابة');
                                    } catch {}
                                }}>حفظ سحابي</button>
                                <button className="px-3 py-2 rounded bg-gray-200 text-sm flex-1" onClick={async ()=>{
                                    try {
                                        const db = await ensureFirebase();
                                        const docSnap = await db.collection('fieldmaps').doc(selectedContract).get();
                                        if (docSnap.exists) {
                                            const data = docSnap.data();
                                            if (data.page1) setFieldMap(data.page1);
                                            if (data.page2) setFieldMap2(data.page2);
                                            localStorage.setItem(`romaFieldMap_${selectedContract}`, JSON.stringify(data.page1 || {}));
                                            localStorage.setItem(`romaFieldMap2_${selectedContract}`, JSON.stringify(data.page2 || {}));
                                            addNotice('تم استرجاع الإحداثيات من السحابة');
                                        } else {
                                            addNotice('لا توجد إحداثيات على السحابة لهذا القالب');
                                        }
                                    } catch {}
                                }}>استرجاع سحابي</button>
                            </div>
                             <div className="flex items-end gap-2 mt-2">
                                 <button className="px-3 py-2 rounded bg-green-600 text-white text-sm flex-1" onClick={() => {
                                     const config = {
                                         page1: fieldMap,
                                         page2: fieldMap2,
                                         contract: selectedContract,
                                         timestamp: new Date().toISOString()
                                     };
                                     const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
                                     const url = URL.createObjectURL(blob);
                                     const a = document.createElement('a');
                                     a.href = url;
                                     a.download = `roma_config_${selectedContract}.json`;
                                     a.click();
                                     URL.revokeObjectURL(url);
                                 }}>تصدير ملف إعدادات</button>
                                 <label className="px-3 py-2 rounded bg-blue-600 text-white text-sm flex-1 text-center cursor-pointer">
                                     استيراد ملف إعدادات
                                     <input type="file" accept=".json" className="hidden" onChange={(e) => {
                                         const file = e.target.files?.[0];
                                         if (!file) return;
                                         const reader = new FileReader();
                                         reader.onload = (ev) => {
                                             try {
                                                 const config = JSON.parse(ev.target.result);
                                                 if (config.page1 && config.page2) {
                                                     setFieldMap(config.page1);
                                                     setFieldMap2(config.page2);
                                                     addNotice('تم استيراد الإعدادات بنجاح');
                                                 } else {
                                                     addNotice('ملف الإعدادات غير صالح');
                                                 }
                                             } catch {
                                                 addNotice('حدث خطأ أثناء قراءة الملف');
                                             }
                                         };
                                         reader.readAsText(file);
                                         e.target.value = ''; 
                                     }} />
                                 </label>
                                 <button className="px-3 py-2 rounded bg-gray-800 text-white text-sm flex-1" onClick={()=>{
                                     const snap = { ts: new Date().toISOString(), fm1: fieldMap, fm2: fieldMap2, contract: selectedContract };
                                     const key = `romaFieldVersions_${selectedContract}`;
                                     const arr = JSON.parse(localStorage.getItem(key) || '[]');
                                     arr.push(snap);
                                     localStorage.setItem(key, JSON.stringify(arr));
                                     setSavedVersions(arr);
                                     addNotice('تم حفظ نسخة من الإحداثيات');
                                 }}>حفظ نسخة</button>
                                 <button className="px-3 py-2 rounded bg-gray-200 text-sm flex-1" onClick={()=>{
                                     const key = `romaFieldVersions_${selectedContract}`;
                                     const arr = JSON.parse(localStorage.getItem(key) || '[]');
                                     if (!arr.length) { addNotice('لا توجد نسخ محفوظة'); return; }
                                     const last = arr[arr.length - 1];
                                     setFieldMap(last.fm1);
                                     setFieldMap2(last.fm2);
                                     addNotice('تم الاسترجاع من آخر نسخة محفوظة');
                                 }}>استرجاع آخر نسخة</button>
                             </div>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">

                            <div>
                                <label className="block text-sm mb-1">جودة الطباعة</label>
                                <input type="range" min="1" max="4" step="1" value={quality} onChange={(e)=>setQuality(Number(e.target.value))} className="w-full" />
                            </div>
                            <div>
                                <label className="block text-sm mb-1">حجم الخط</label>
                                <input type="range" min="1.6" max="3" step="0.1" value={fontScale} onChange={(e)=>setFontScale(Number(e.target.value))} className="w-full" />
                            </div>
                            <div className="flex items-end">
                                <button className="px-3 py-2 rounded bg-gray-200 text-sm" onClick={resetFormData}>تفريغ</button>
                                <button className="ml-2 px-3 py-2 rounded bg-gold text-white text-sm" onClick={()=>{ resetFormData(); setSelectedPage(1); }}>إضافة جديد</button>
                            </div>
                            <div className="col-span-1 md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm mb-1">شعار التقرير (صورة)</label>
                                    <input type="file" accept="image/*" className="w-full text-sm" onChange={(e)=>uploadLogo(e.target.files?.[0] || null)} />
                                </div>
                                <div className="flex items-end gap-2">
                                    <button className="px-3 py-2 rounded bg-gray-200 text-sm" onClick={clearLogo}>حذف الشعار</button>
                                    {logoDataUrl && <img src={logoDataUrl} alt="Logo" className="h-10 w-auto border rounded" />}
                                </div>
                            </div>
                            <div className="col-span-1 md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-sm mb-1">تنبيه العدد</label>
                                    <input type="number" className="w-full px-3 py-2 border rounded" value={alertNumberThreshold} onChange={(e)=>{ const v=Number(e.target.value||0); setAlertNumberThreshold(v); localStorage.setItem('romaAlertNumberThreshold', String(v)); }} />
                                </div>
                                <div>
                                    <label className="block text-sm mb-1">تنبيه المبلغ</label>
                                    <input type="number" className="w-full px-3 py-2 border rounded" value={alertAmountThreshold} onChange={(e)=>{ const v=Number(e.target.value||0); setAlertAmountThreshold(v); localStorage.setItem('romaAlertAmountThreshold', String(v)); }} />
                                </div>
                                <div className="flex items-end">
                                    <label className="inline-flex items-center gap-2">
                                        <input type="checkbox" checked={alertOverdueEnabled} onChange={(e)=>{ const v=e.target.checked; setAlertOverdueEnabled(v); localStorage.setItem('romaAlertOverdueEnabled', v?'1':'0'); }} />
                                        <span>تنبيه تأخر التسديد</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                        
                        <Section title="إدارة القوالب">
                            <div className="flex gap-2 mb-2">
                                <button className="px-3 py-2 rounded bg-gold text-white text-sm w-full md:w-auto" onClick={()=>setShowAddTpl(!showAddTpl)}>{showAddTpl?'إلغاء':'إضافة قالب جديد'}</button>
                            </div>
                            {showAddTpl && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="md:col-span-2 border p-3 rounded bg-gray-50">
                                        <label className="block text-sm mb-1 font-bold text-gray-700">استيراد من ملف PDF (يتم تعيين الصفحتين تلقائيًا)</label>
                                        <input type="file" accept="application/pdf" className="w-full text-sm" onChange={async (e)=>{
                                            const f = e.target.files?.[0];
                                            if (!f) return;
                                            try {
                                                const p1 = await pdfToImage(f, 1);
                                                const p2 = await pdfToImage(f, 2);
                                                if (p1) setTplP1(p1);
                                                if (p2) setTplP2(p2);
                                                else if (p1) setTplP2(p1);
                                            } catch (err) {
                                                alert('فشل قراءة PDF: ' + err.message);
                                            }
                                        }} />
                                    </div>
                                    <div>
                                        <label className="block text-sm mb-1">اسم القالب</label>
                                        <input className="w-full px-3 py-2 border rounded" value={tplName} onChange={(e)=>setTplName(e.target.value)} />
                                    </div>
                                    <div>
                                        <label className="block text-sm mb-1">صورة الصفحة 1 {typeof tplP1 === 'string' ? '(تم التحديد)' : ''}</label>
                                        <input type="file" accept="image/*,application/pdf" className="w-full text-sm" onChange={(e)=>setTplP1(e.target.files?.[0] || null)} />
                                    </div>
                                    <div>
                                        <label className="block text-sm mb-1">صورة الصفحة 2 {typeof tplP2 === 'string' ? '(تم التحديد)' : ''}</label>
                                        <input type="file" accept="image/*,application/pdf" className="w-full text-sm" onChange={(e)=>setTplP2(e.target.files?.[0] || null)} />
                                    </div>
                                    <div className="flex items-end">
                                        <button className="px-3 py-2 rounded bg-gray-800 text-white text-sm w-full" onClick={addTemplate}>حفظ القالب</button>
                                    </div>
                                </div>
                            )}
                            <div className="mt-3">
                                {templates.length===0 ? (
                                    <div className="text-gray-500 text-sm">لا توجد قوالب مضافة</div>
                                ) : (
                                    <div className="space-y-2">
                                        {templates.map(t => (
                                            <div key={t.name} className="flex items-center justify-between border rounded px-3 py-2 text-sm">
                                                <div>{t.name}</div>
                                                <div className="flex gap-2">
                                                    <button className="px-2 py-1 rounded bg-gray-200" onClick={()=>setSelectedContract(t.name)}>تفعيل</button>
                                                    <button className="px-2 py-1 rounded bg-red-500 text-white" onClick={()=>removeTemplate(t.name)}>حذف</button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </Section>
                        
                        <Section title="التقارير الشهرية">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm mb-1">الشهر</label>
                                    <input type="month" className="w-full px-3 py-2 border rounded" value={reportsMonth} onChange={(e)=>setReportsMonth(e.target.value)} />
                                </div>
                                <div className="flex items-end gap-2">
                                    <button className="px-3 py-2 rounded bg-gray-800 text-white text-sm flex-1" onClick={fetchMonthlyReports}>تحديث</button>
                                    <button className="px-3 py-2 rounded bg-gray-200 text-sm flex-1" onClick={exportMonthlyPDF} disabled={reports.length===0}>تصدير PDF</button>
                                </div>
                            </div>
                            <div className="mt-3 overflow-x-auto">
                                {loadingReports ? (
                                    <div className="text-gray-500">جاري التحميل...</div>
                                ) : reports.length === 0 ? (
                                    <div className="text-gray-500">لا توجد عقود لهذا الشهر</div>
                                ) : (
                                    <div className="border rounded min-w-[600px]">
                                        <div className="grid grid-cols-6 gap-2 p-2 bg-gray-100 text-xs font-bold">
                                            <div>التاريخ</div>
                                            <div>المستخدم</div>
                                            <div>النوع</div>
                                            <div>العدد</div>
                                            <div>نوع العقار</div>
                                            <div>المبلغ</div>
                                        </div>
                                        {reports.map((r)=>(
                                            <div key={r.id} className="grid grid-cols-6 gap-2 p-2 text-xs border-t">
                                                <div>{r.ts}</div>
                                                <div>{r.user}</div>
                                                <div>{r.contract_type}</div>
                                                <div>{r.contract_no}</div>
                                                <div>{(r.data && r.data.property_type) || ''}</div>
                                                <div>{(r.data && r.data.total_amount) || ''}</div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </Section>
                        
                        {selectedField && (
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm mb-1">الحقل</label>
                                    <input className="w-full px-3 py-2 border rounded" value={selectedField} readOnly />
                                    <div className="mt-2 flex items-center gap-2">
                                        <input 
                                            type="checkbox" 
                                            id="hideFieldCb"
                                            checked={!!hiddenFields[selectedField]} 
                                            onChange={(e) => {
                                                const val = e.target.checked;
                                                setHiddenFields(prev => {
                                                    const next = { ...prev };
                                                    if (val) next[selectedField] = true;
                                                    else delete next[selectedField];
                                                    return next;
                                                });
                                            }} 
                                        />
                                        <label htmlFor="hideFieldCb" className="text-sm font-bold text-red-600">إخفاء هذا الحقل من الطباعة</label>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm mb-1">المحاذاة</label>
                                    <select className="w-full px-3 py-2 border rounded" value={(selectedPage===1?fieldMap:selectedField?fieldMap2:fieldMap)[selectedField].align} onChange={(e) => {
                                        if (selectedPage===1) setFieldMap({ ...fieldMap, [selectedField]: { ...fieldMap[selectedField], align: e.target.value } });
                                        else setFieldMap2({ ...fieldMap2, [selectedField]: { ...fieldMap2[selectedField], align: e.target.value } });
                                    }}>
                                        <option value="right">يمين</option>
                                        <option value="left">يسار</option>
                                        <option value="center">منتصف</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm mb-1">حجم الخط</label>
                                    <input 
                                        type="number" 
                                        step="0.1" 
                                        className="w-full px-3 py-2 border rounded" 
                                        placeholder={`افتراضي (${fontScale})`}
                                        value={(selectedPage===1?fieldMap:fieldMap2)[selectedField].fontSize || ''} 
                                        onChange={(e) => {
                                            const val = e.target.value ? Number(e.target.value) : undefined;
                                            if (selectedPage===1) setFieldMap({ ...fieldMap, [selectedField]: { ...fieldMap[selectedField], fontSize: val } });
                                            else setFieldMap2({ ...fieldMap2, [selectedField]: { ...fieldMap2[selectedField], fontSize: val } });
                                        }} 
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm mb-1">X</label>
                                    <input type="number" className="w-full px-3 py-2 border rounded" value={Math.round((selectedPage===1?fieldMap:fieldMap2)[selectedField].x)} onChange={(e) => {
                                        if (selectedPage===1) setFieldMap({ ...fieldMap, [selectedField]: { ...fieldMap[selectedField], x: Number(e.target.value) } });
                                        else setFieldMap2({ ...fieldMap2, [selectedField]: { ...fieldMap2[selectedField], x: Number(e.target.value) } });
                                    }} />
                                </div>
                                <div>
                                    <label className="block text-sm mb-1">Y</label>
                                    <input type="number" className="w-full px-3 py-2 border rounded" value={Math.round((selectedPage===1?fieldMap:fieldMap2)[selectedField].y)} onChange={(e) => {
                                        if (selectedPage===1) setFieldMap({ ...fieldMap, [selectedField]: { ...fieldMap[selectedField], y: Number(e.target.value) } });
                                        else setFieldMap2({ ...fieldMap2, [selectedField]: { ...fieldMap2[selectedField], y: Number(e.target.value) } });
                                    }} />
                                </div>
                                <div>
                                    <label className="block text-sm mb-1">العرض</label>
                                    <input type="number" className="w-full px-3 py-2 border rounded" value={Math.round((selectedPage===1?fieldMap:fieldMap2)[selectedField].width)} onChange={(e) => {
                                        if (selectedPage===1) setFieldMap({ ...fieldMap, [selectedField]: { ...fieldMap[selectedField], width: Number(e.target.value) } });
                                        else setFieldMap2({ ...fieldMap2, [selectedField]: { ...fieldMap2[selectedField], width: Number(e.target.value) } });
                                    }} />
                                </div>
                                <div className="flex flex-wrap gap-2 items-end">
                                    <button className="px-3 py-2 bg-gray-200 rounded flex-1" onClick={() => {
                                        if (selectedPage===1) setFieldMap({ ...fieldMap, [selectedField]: { ...fieldMap[selectedField], x: fieldMap[selectedField].x - 5 } });
                                        else setFieldMap2({ ...fieldMap2, [selectedField]: { ...fieldMap2[selectedField], x: fieldMap2[selectedField].x - 5 } });
                                    }}>يسار 5</button>
                                    <button className="px-3 py-2 bg-gray-200 rounded flex-1" onClick={() => {
                                        if (selectedPage===1) setFieldMap({ ...fieldMap, [selectedField]: { ...fieldMap[selectedField], x: fieldMap[selectedField].x + 5 } });
                                        else setFieldMap2({ ...fieldMap2, [selectedField]: { ...fieldMap2[selectedField], x: fieldMap2[selectedField].x + 5 } });
                                    }}>يمين 5</button>
                                    <button className="px-3 py-2 bg-gray-200 rounded flex-1" onClick={() => {
                                        if (selectedPage===1) setFieldMap({ ...fieldMap, [selectedField]: { ...fieldMap[selectedField], y: fieldMap[selectedField].y - 5 } });
                                        else setFieldMap2({ ...fieldMap2, [selectedField]: { ...fieldMap2[selectedField], y: fieldMap2[selectedField].y - 5 } });
                                    }}>أعلى 5</button>
                                    <button className="px-3 py-2 bg-gray-200 rounded flex-1" onClick={() => {
                                        if (selectedPage===1) setFieldMap({ ...fieldMap, [selectedField]: { ...fieldMap[selectedField], y: fieldMap[selectedField].y + 5 } });
                                        else setFieldMap2({ ...fieldMap2, [selectedField]: { ...fieldMap2[selectedField], y: fieldMap2[selectedField].y + 5 } });
                                    }}>أسفل 5</button>
                                </div>
                            </div>
                        )}
                    </Section>
                    
                    <Section title="معلومات العقد">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <Input label="العدد" name="contract_no" value={formData.contract_no} onChange={handleChange} />
                            <Input label="التاريخ" type="date" name="contract_date" value={formData.contract_date} onChange={handleChange} />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={!!formData.qr_enabled}
                                    onChange={(e)=>setFormData(fd=>({ ...fd, qr_enabled: e.target.checked }))}
                                />
                                <label className="text-sm">إضافة رمز QR في صفحة 1</label>
                            </div>
                            <input
                                type="text"
                                className="w-full px-3 py-2 border rounded"
                                placeholder="نص QR (اختياري)"
                                value={formData.qr_text || ""}
                                onChange={(e)=>setFormData(fd=>({ ...fd, qr_text: e.target.value }))}
                            />
                        </div>
                    </Section>

                    <Section title="الطرف الأول (البائع)">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <Input label="الاسم الكامل" name="seller_name" value={formData.seller_name} onChange={handleChange} />
                            <Input label="رقم الهوية" name="seller_id" value={formData.seller_id} onChange={handleChange} />
                            <Input label="رقم الهاتف" name="seller_phone" value={formData.seller_phone} onChange={handleChange} />
                            <Input label="العنوان" name="seller_address" value={formData.seller_address} onChange={handleChange} />
                        </div>
                    </Section>

                    <Section title="الطرف الثاني (المشتري)">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <Input label="الاسم الكامل" name="buyer_name" value={formData.buyer_name} onChange={handleChange} />
                            <Input label="رقم الهوية" name="buyer_id" value={formData.buyer_id} onChange={handleChange} />
                            <Input label="رقم الهاتف" name="buyer_phone" value={formData.buyer_phone} onChange={handleChange} />
                            <Input label="العنوان" name="buyer_address" value={formData.buyer_address} onChange={handleChange} />
                        </div>
                    </Section>

                    <Section title="الشهود">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <Input label="اسم الشاهد الأول" name="witness_1" value={formData.witness_1} onChange={handleChange} />
                            <Input label="اسم الشاهد الثاني" name="witness_2" value={formData.witness_2} onChange={handleChange} />
                        </div>
                    </Section>

                    <Section title="تفاصيل العقار">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <Input label="نوع العقار" name="property_type" value={formData.property_type} onChange={handleChange} />
                            <Input label="الموقع" name="property_location" value={formData.property_location} onChange={handleChange} />
                            <Input label="المساحة" name="property_area" value={formData.property_area} onChange={handleChange} />
                            <Input label="رقم القطعة / السند" name="property_plot" value={formData.property_plot} onChange={handleChange} />
                            <div className="md:col-span-2">
                                <Input label="الحدود والأوصاف" name="property_boundaries" value={formData.property_boundaries} onChange={handleChange} />
                            </div>
                        </div>
                    </Section>

                    <Section title="الدفوعات">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <Input label="المبلغ الكلي" name="total_amount" value={formData.total_amount} onChange={handleChange} />
                            <Input label="المبلغ كتابة" name="amount_text" value={formData.amount_text} onChange={handleChange} />
                            <Input label="الواصل" name="paid_amount" value={formData.paid_amount} onChange={handleChange} />
                            <Input label="الواصل كتابةً" name="paid_amount_text" value={formData.paid_amount_text || ""} onChange={handleChange} />
                            <Input label="المتبقي" name="remaining_amount" value={formData.remaining_amount} onChange={handleChange} />
                            <Input label="المتبقي كتابةً" name="remaining_amount_text" value={formData.remaining_amount_text || ""} onChange={handleChange} />
                            <div className="md:col-span-2">
                                <Input label="تاريخ التسديد" name="payment_date" value={formData.payment_date} onChange={handleChange} />
                            </div>
                        </div>
                    </Section>

                    <Section title="الأقساط والجدولة">
                        <div className="space-y-3">
                            {formData.installments && formData.installments.map((inst, idx) => (
                                <div key={idx} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end border p-2 rounded bg-white">
                                    <div className="flex-1">
                                        <label className="block text-xs mb-1">المبلغ</label>
                                        <input type="text" className="w-full px-2 py-1 border rounded" value={inst.amount} onChange={(e)=>handleInstallmentChange(idx, 'amount', e.target.value)} />
                                    </div>
                                    <div className="flex-1">
                                        <label className="block text-xs mb-1">التاريخ</label>
                                        <input type="date" className="w-full px-2 py-1 border rounded" value={inst.date} onChange={(e)=>handleInstallmentChange(idx, 'date', e.target.value)} />
                                    </div>
                                    <button onClick={()=>handleRemoveInstallment(idx)} className="bg-red-500 text-white px-2 py-1 rounded text-xs h-8 sm:w-auto w-full">حذف</button>
                                </div>
                            ))}
                            <button onClick={handleAddInstallment} className="w-full py-2 bg-gray-100 hover:bg-gray-200 rounded text-sm font-bold border border-dashed border-gray-400 text-gray-600 transition-colors">+ إضافة دفعة جديدة</button>
                        </div>
                    </Section>
                    
                    <Section title="البنود والملاحظات">
                        <Input label="البند 3 (يظهر في الصفحة 1)" name="clause3" value={formData.clause3} onChange={handleChange} />
                        <Input label="البند 4 (يظهر في الصفحة 2)" name="clause4" value={formData.clause4} onChange={handleChange} />
                        {/* <Input label="البند 6 (يظهر في الصفحة 2)" name="clause6" value={formData.clause6} onChange={handleChange} /> */}
                        <Input label="ملاحظات عامة" name="notes" value={formData.notes} onChange={handleChange} />
                        <Input label="ملاحظة 1" name="note_1" value={formData.note_1} onChange={handleChange} />
                        <Input label="ملاحظة 2" name="note_2" value={formData.note_2} onChange={handleChange} />
                    </Section>

                    <button 
                        onClick={handleDownload}
                        className="w-full bg-gold hover:bg-gold-dark text-white font-bold py-4 px-6 rounded-lg shadow-lg transition duration-200 flex items-center justify-center gap-2 mt-8"
                    >
                        <span>حفظ وطباعة PDF متعدد الصفحات</span>
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                    </button>
                    <button 
                        onClick={handleExportPDF}
                        className="w-full bg-gray-800 hover:bg-black text-white font-bold py-3 px-6 rounded-lg shadow mt-3"
                    >
                        تصدير PDF متعدد الصفحات
                    </button>
                    {alertMsg && <div className="mt-3 p-3 bg-red-500 text-white text-sm rounded">{alertMsg}</div>}
                </div>
            </div>

            <div ref={previewAreaRef} className={`flex-1 bg-gray-100 p-4 md:p-8 flex items-start justify-center overflow-auto ${mobileTab === 'preview' ? 'block h-[calc(100vh-60px)]' : 'hidden md:flex'}`}>
                <div 
                    className={`${showFrame ? 'relative shadow-2xl bg-white rounded-xl border border-gray-300' : 'relative bg-transparent'}`} 
                    style={{ 
                        width: `${previewWidth * zoom}px`, 
                        minWidth: `${previewWidth * zoom}px`, // Ensure it doesn't shrink
                        maxWidth: 'none', 
                        aspectRatio: imgAR, 
                        transformOrigin: 'top center',
                        marginBottom: '100px'
                    }} 
                    key={selectedPage}
                    ref={previewRef}
                >
                    <div style={{ position: 'absolute', top: '-60px', left: '0', right: '0', zIndex: 50 }} className="flex justify-center no-capture">
                        <div className="bg-white/90 backdrop-blur border rounded-full shadow-lg p-2 flex items-center gap-2">
                             <button className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-lg" onClick={()=>setZoom(z=>Math.max(0.1, z - 0.1))}>-</button>
                             <span className="text-sm font-bold w-12 text-center">{Math.round(zoom * 100)}%</span>
                             <button className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-lg" onClick={()=>setZoom(z=>Math.min(3, z + 0.1))}>+</button>
                             
                             <div className="w-[1px] h-6 bg-gray-300 mx-1"></div>
                             
                             <button className="px-3 py-1.5 rounded-full hover:bg-gray-100 text-sm font-medium" onClick={()=>{
                                 const area = previewAreaRef.current ? previewAreaRef.current.getBoundingClientRect() : null;
                                 if (area) {
                                     setPreviewWidth(area.width - 64); // padding
                                     setZoom(1);
                                 }
                             }}>احتواء</button>
                             
                             <button className="px-3 py-1.5 rounded-full hover:bg-gray-100 text-sm font-medium" onClick={()=>{
                                 setPreviewWidth(2480); // Full resolution
                                 setZoom(1);
                             }}>دقة كاملة</button>

                             <div className="w-[1px] h-6 bg-gray-300 mx-1"></div>

                             <button className="px-3 py-1.5 rounded-full hover:bg-gray-100 text-sm font-medium" onClick={()=>setShowFrame(v=>!v)}>
                                {showFrame ? 'إطار' : 'بدون إطار'}
                             </button>
                        </div>
                    </div>
                    {(() => {
                        const custom = templates.find(t => t.name === selectedContract);
                        const src = custom ? (selectedPage===1 ? custom.page1 : custom.page2) : (selectedContract==='new' ? (selectedPage===1?page1SrcNew:page2SrcNew) : (selectedPage===1?page1SrcOld:page2SrcOld));
                        return <img src={src} alt="Contract Template" className="w-full h-full object-contain bg-white" onLoad={(e)=>{ setPreviewLoading(false); const w=e.target.naturalWidth; const h=e.target.naturalHeight; if (w && h) setImgAR(w/h); }} onError={()=>setPreviewLoading(false)} />;
                    })()}

                    {!hideOverlays && (selectedPage===1?Object.entries(fieldMap):Object.entries(fieldMap2).filter(([n])=>PAGE2_ALLOW.has(n))).filter(([name])=> name==='contract_no' ? true : !hiddenFields[name]).map(([name, cfg]) => {
                        const formatDisplay = (n, v) => {
                            if (n === 'contract_date' && v) {
                                const parts = v.split('-');
                                if (parts.length === 3) {
                                    const [yyyy, mm, dd] = parts;
                                    return `${dd} / ${mm} / ${yyyy}`;
                                }
                            }
                            if (n === 'contract_no') {
                                if (!v) return formatContractNo(computeCurrentNo());
                                return v;
                            }
                            return v || "";
                        };
                        const val = formatDisplay(name, formData[name]);
                        const containerW = previewRef.current ? previewRef.current.getBoundingClientRect().width : 1000;
                        const imgW = 2480;
                        const targetW = (cfg.width / imgW) * containerW;
                        const pxPerFs = containerW / 100;
                        const baseFs = cfg.fontSize || fontScale;
                        const estTextW = (val || '').length * (baseFs * pxPerFs) * 0.6;
                        const fitFs = estTextW > targetW ? Math.max(0.6, baseFs * (targetW / Math.max(1, estTextW))) : baseFs;
                        const base = getStyle(cfg.x, cfg.y, cfg.width, cfg.align, fitFs, containerW);
                        const isOverflow = estTextW > targetW;
                        const debug = calibrate ? { border: selectedField === name ? '2px solid rgba(255,0,0,0.8)' : '1px dashed rgba(255,0,0,0.4)', backgroundColor: isOverflow ? 'rgba(255,200,200,0.3)' : 'rgba(255,255,255,0.2)', cursor: 'move', padding: '0 4px' } : {};
                        return (
                            <div
                                key={name}
                                data-name={name}
                                data-page={selectedPage}
                                style={{ ...base, ...debug }}
                                onMouseDown={(e) => onOverlayMouseDown(name, e)}
                                onClick={() => {
                                    setSelectedField(name);
                                    setSelectedFields(sf => sf.includes(name) ? sf.filter(x=>x!==name) : [...sf, name]);
                                }}
                                onTouchStart={(e) => onOverlayTouchStart(name, e)}
                                onTouchMove={onOverlayTouchMove}
                                onTouchEnd={onOverlayTouchEnd}
                            >
                                {val}
                            </div>
                        );
                    })}
                    {loading && (
                        <div className="no-capture absolute inset-0 bg-white/60 flex flex-col items-center justify-center gap-3 text-gray-700 font-bold">
                            <div>جاري إنشاء PDF...</div>
                            <button className="px-4 py-2 bg-red-600 text-white rounded" onClick={()=>{ abortRef.current = true; }}>إلغاء</button>
                        </div>
                    )}
                    {previewLoading && (
                        <div className="no-capture absolute inset-0 bg-white/70 flex items-center justify-center">
                            <div className="animate-pulse w-3/4 h-1/2 bg-gray-200 rounded"></div>
                        </div>
                    )}
                </div>
            </div>
            {mobileTab === 'preview' && (
                <div className="md:hidden fixed bottom-[65px] left-0 right-0 px-4 pb-2 z-50">
                    <div className="bg-white border rounded-lg shadow flex gap-2 p-2">
                        <button className="flex-1 bg-gold text-white rounded py-2" onClick={handleDownload}>طباعة</button>
                        <button className="flex-1 bg-gray-800 text-white rounded py-2" onClick={handleExportPDF}>تصدير</button>
                    </div>
                </div>
            )}
            {mobileTab === 'preview' && (
                <div className="md:hidden fixed bottom-[65px] left-0 right-0 px-4 pb-2 z-50">
                    <div className="bg-white border rounded-lg shadow flex gap-2 p-2">
                        <button className="flex-1 bg-gold text-white rounded py-2" onClick={handleDownload}>طباعة</button>
                        <button className="flex-1 bg-gray-800 text-white rounded py-2" onClick={handleExportPDF}>تصدير</button>
                    </div>
                </div>
            )}
            {showSettings && (
                <div className="no-capture fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
                        <h3 className="text-xl font-bold mb-4 text-gold">إعدادات الدخول</h3>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-sm mb-1">المستخدم الجديد</label>
                                <input className="w-full px-3 py-2 border rounded" value={newUser} onChange={(e)=>setNewUser(e.target.value)} />
                            </div>
                            <div>
                                <label className="block text-sm mb-1">كلمة المرور الجديدة</label>
                                <input type="password" className="w-full px-3 py-2 border rounded" value={newPass} onChange={(e)=>setNewPass(e.target.value)} />
                            </div>
                            <div className="flex items-center gap-2">
                                <input type="checkbox" checked={darkMode} onChange={(e)=>setDarkMode(e.target.checked)} />
                                <label className="text-sm">وضع ليلي</label>
                            </div>
                            {settingsMsg && <div className="text-sm text-green-700">{settingsMsg}</div>}
                            <div className="flex justify-end gap-2 pt-2">
                                <button className="px-3 py-2 rounded bg-gray-200" onClick={()=>setShowSettings(false)}>إغلاق</button>
                                <button className="px-3 py-2 rounded bg-gold text-white" onClick={saveCredentials}>حفظ</button>
                                <button className="px-3 py-2 rounded bg-gray-800 text-white" onClick={resetAppCache}>مسح الكاش</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {showAbout && (
                <div className="no-capture fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="w-full max-w-lg rounded-xl shadow-2xl overflow-hidden">
                        <div className="bg-gradient-to-l from-gold to-gold-dark p-5 text-white flex items-center gap-4">
                            <img src="Logo.png" alt="Logo" className="h-12 w-12 rounded-full ring-2 ring-white/60" />
                            <div className="flex-1">
                                <div className="text-2xl font-extrabold">حول التطبيق</div>
                                <div className="text-sm opacity-90">إصدار {typeof window !== 'undefined' ? (window.appVersion || '1.1.0') : '1.1.0'}</div>
                            </div>
                            <button className="px-3 py-2 bg-white/20 hover:bg-white/30 rounded" onClick={()=>setShowAbout(false)}>إغلاق</button>
                        </div>
                        <div className="bg-white p-6">
                            <div className="text-center space-y-3">
                                <div className="text-2xl font-extrabold text-gold">عقارات روما للاستثمار  </div>
                                <div className="text-gray-600 text-lg">مطور التطبيق: شمس الدين</div>
                            </div>
                            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="rounded-lg border p-3 text-center">
                                    <div className="text-sm text-gray-500">الألوان</div>
                                    <div className="mt-2 h-6 w-full rounded bg-gradient-to-r from-gold to-gold-dark"></div>
                                </div>
                                <div className="rounded-lg border p-3 text-center">
                                    <div className="text-sm text-gray-500">الخط</div>
                                    <div className="mt-2 text-gray-700">Tajawal</div>
                                </div>
                                <div className="rounded-lg border p-3 text-center">
                                    <div className="text-sm text-gray-500">المنصة</div>
                                    <div className="mt-2 text-gray-700">{(navigator.userAgent || '').includes('Electron') ? 'Electron' : 'Web'}</div>
                                </div>
                            </div>
                            <div className="mt-6 flex justify-end">
                                <button className="px-4 py-2 bg-gold text-white rounded hover:bg-gold-dark" onClick={()=>setShowAbout(false)}>إغلاق</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* نافذة الادمن تم تعطيلها بناءً على طلب المستخدم */}
            
            <div className="md:hidden fixed bottom-0 left-0 right-0 h-[60px] bg-white border-t flex justify-around items-center z-50 shadow-[0_-2px_10px_rgba(0,0,0,0.1)]">
                <button 
                    onClick={()=>setMobileTab('form')}
                    className={`flex flex-col items-center justify-center w-1/2 h-full ${mobileTab==='form' ? 'text-gold bg-yellow-50' : 'text-gray-500'}`}
                >
                    <span className="text-xl">📝</span>
                    <span className="text-xs font-bold mt-1">البيانات</span>
                </button>
                <div className="w-[1px] h-3/4 bg-gray-200"></div>
                <button 
                    onClick={()=>setMobileTab('preview')}
                    className={`flex flex-col items-center justify-center w-1/2 h-full ${mobileTab==='preview' ? 'text-gold bg-yellow-50' : 'text-gray-500'}`}
                >
                    <span className="text-xl">👁️</span>
                    <span className="text-xs font-bold mt-1">المعاينة</span>
                </button>
                <div className="w-[1px] h-3/4 bg-gray-200"></div>
                <button 
                    onClick={()=>setMobileTab('archive')}
                    className={`flex flex-col items-center justify-center w-1/2 h-full ${mobileTab==='archive' ? 'text-gold bg-yellow-50' : 'text-gray-500'}`}
                >
                    <span className="text-xl">📦</span>
                    <span className="text-xs font-bold mt-1">الأرشيف</span>
                </button>
            </div>
        </div>
    );
};

