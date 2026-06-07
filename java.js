// --- AYARLAR ---
const API_KEY = "AIzaSyBx0jrL171lWffNg0g-fNjBtYmme4NaGcw"; // <-- KANKA API KEY BURAYA!
const MODEL = "gemini-2.5-flash"; 

// --- GLOBAL DEĞİŞKENLER ---
window.secilenDosyaBase64 = null;
window.secilenDosyaMime = null;
let currentChatId = null; 
let currentUser = sessionStorage.getItem("activeUser") || null; 
let sesAcik = true; // Ses varsayılan olarak AÇIK

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = 'tr-TR'; // Türkçe dinle
    recognition.continuous = false; // Tek cümle al ve dur
}

console.log("Sistem ve Ses Motoru Hazır...");

// ==========================================
//     SAYFA YÜKLENİNCE
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
    if (currentUser) baslat(currentUser);

    const dosyaInput = document.getElementById("dosyaInput");
    if(dosyaInput) {
        dosyaInput.addEventListener("change", function() {
            const file = this.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = function(e) {
                    window.secilenDosyaBase64 = e.target.result.split(',')[1];
                    window.secilenDosyaMime = file.type;
                    document.getElementById("dosyaOnizleme").style.display = "flex";
                    document.getElementById("dosyaAdi").innerHTML = `<i class="fa-solid fa-paperclip"></i> ${file.name}`;
                };
                reader.readAsDataURL(file);
            }
        });
    }

    const inputEl = document.getElementById("kullanici-girdisi");
    if(inputEl) {
        inputEl.addEventListener("keypress", function(e) {
            if (e.key === "Enter") { e.preventDefault(); window.mesajGonder(); }
        });
    }
});

window.sesleYaz = function() {
    if (!recognition) {
        alert("Tarayıcın sesli komutu desteklemiyor (Chrome kullan).");
        return;
    }

    const micBtn = document.getElementById("micBtn");
    
    // Başlat
    try {
        recognition.start();
        micBtn.classList.add("mic-aktif"); // Kırmızı yap
        document.getElementById("kullanici-girdisi").placeholder = "Dinliyorum...";
    } catch (e) {
        console.log("Mikrofon zaten açık olabilir.");
    }

    // Ses Algılandığında
    recognition.onresult = function(event) {
        const soylenen = event.results[0][0].transcript;
        document.getElementById("kullanici-girdisi").value = soylenen;
        
        // 1 saniye bekle ve otomatik gönder
        setTimeout(() => {
            window.mesajGonder();
        }, 1000);
    };

    // Dinleme Bitince
    recognition.onend = function() {
        micBtn.classList.remove("mic-aktif"); // Normale dön
        document.getElementById("kullanici-girdisi").placeholder = "Bir soru sor...";
    };
};

// ==========================================
//     SESLİ OKUMA SİSTEMİ (GERİ GELDİ)
// ==========================================

// Header'daki butona basınca sesi açar/kapatır
window.sesAcKapa = function() {
    sesAcik = !sesAcik;
    const icon = document.querySelector("#soundBtn i");
    if(sesAcik) {
        icon.className = "fa-solid fa-volume-high";
    } else {
        icon.className = "fa-solid fa-volume-xmark";
        window.speechSynthesis.cancel(); // Anında sustur
    }
};

// Bu fonksiyon metni temizleyip okur
window.sesliOku = function(hamMetin) {
    if(!sesAcik) return; // Ses kapalıysa okuma

    // --- TEMİZLİK (Resim linklerini ve kodları okumasın) ---
    let temizMetin = hamMetin.split("||")[0]; // Promptları at
    temizMetin = temizMetin.replace(/<[^>]*>?/gm, ' '); // HTML tagleri sil
    temizMetin = temizMetin.replace(/https?:\/\/\S+/g, ''); // Linkleri sil
    temizMetin = temizMetin.replace(/[\*\#\_]/g, ''); // İşaretleri sil
    
    // Konuşma Motoru
    window.speechSynthesis.cancel(); // Önceki konuşmayı durdur
    const utterance = new SpeechSynthesisUtterance(temizMetin);
    utterance.lang = 'tr-TR';
    utterance.rate = 1.0; 
    
    // Chrome bazen sesleri geç yükler, onu bekleyelim
    let voices = window.speechSynthesis.getVoices();
    if(voices.length === 0) {
        window.speechSynthesis.onvoiceschanged = () => {
            window.speechSynthesis.speak(utterance);
        };
    } else {
        window.speechSynthesis.speak(utterance);
    }
};

// ==========================================
//     SİSTEM FONKSİYONLARI (KAYIT/GİRİŞ)
// ==========================================

window.formDegistir = function(tip) {
    const loginBox = document.getElementById("loginBox");
    const registerBox = document.getElementById("registerBox");
    if(tip === 'kayit') {
        loginBox.style.display = 'none'; registerBox.style.display = 'block';
    } else {
        registerBox.style.display = 'none'; loginBox.style.display = 'block';
    }
};

window.kayitOl = function() {
    const userEl = document.getElementById("regUser");
    const passEl = document.getElementById("regPass");
    if(!userEl.value || !passEl.value) { alert("Boş alan bırakma!"); return; }
    
    const user = userEl.value.trim();
    const pass = passEl.value.trim();
    const usersDB = JSON.parse(localStorage.getItem("usersDB")) || {};

    if(usersDB[user]) { alert("Bu isim alınmış!"); return; }

    usersDB[user] = { password: pass, chats: {} };
    localStorage.setItem("usersDB", JSON.stringify(usersDB));
    alert("Kayıt başarılı! Giriş yap.");
    window.formDegistir('giris');
};

window.girisYap = function() {
    const userEl = document.getElementById("loginUser");
    const passEl = document.getElementById("loginPass");
    const user = userEl.value.trim();
    const pass = passEl.value.trim();
    const usersDB = JSON.parse(localStorage.getItem("usersDB")) || {};

    if(usersDB[user] && usersDB[user].password === pass) {
        sessionStorage.setItem("activeUser", user);
        baslat(user);
    } else {
        alert("Hatalı bilgi!");
    }
};

window.cikisYap = function() {
    if(confirm("Çıkış yapılsın mı?")) {
        sessionStorage.removeItem("activeUser");
        location.reload();
    }
};

function baslat(ad) {
    currentUser = ad;
    document.getElementById("displayUsername").innerText = ad;
    document.getElementById("authScreen").style.display = "none";
    document.getElementById("appContainer").style.display = "flex";
    gecmisiYukle(ad);
    if(!currentChatId) window.yeniSohbet();
}

// ==========================================
//     SOHBET VE AI İŞLEMLERİ
// ==========================================

window.yeniSohbet = function() {
    currentChatId = Date.now().toString();
    document.getElementById("mesajlar").innerHTML = "";
    setTimeout(() => {
        const mesaj = `Merhaba ${currentUser}! 👋<br>Sana nasıl yardımcı olabilirim?`;
        mesajEkle("bot", mesaj);

        
        sohbetiKaydet();
    }, 300);
    gecmisiYukle(currentUser);
};

window.dosyaIptal = function() {
    document.getElementById("dosyaInput").value = "";
    window.secilenDosyaBase64 = null;
    document.getElementById("dosyaOnizleme").style.display = "none";
};

// --- ANA MESAJ GÖNDERME FONKSİYONU ---
window.mesajGonder = async function() {
    const input = document.getElementById("kullanici-girdisi");
    const yazi = input.value.trim();
    if (!yazi && !window.secilenDosyaBase64) return;

    let gosterilecek = yazi;
    if(window.secilenDosyaBase64) gosterilecek += ' <br> <i class="fa-solid fa-image"></i> [Dosya]';
    mesajEkle("kullanici", gosterilecek);
    input.value = "";
    
    const loadingId = "load-" + Date.now();
    mesajEkle("bot", `<span id="${loadingId}"><i class="fa-solid fa-microchip fa-spin"></i> Düşünüyor...</span>`, "color:#94a3b8; font-style:italic");

    const userParts = [];
    if (window.secilenDosyaBase64) userParts.push({ inlineData: { mimeType: window.secilenDosyaMime, data: window.secilenDosyaBase64 } });
    
    const kucukYazi = yazi.toLowerCase();
    const gorselIstendi = kucukYazi.includes("çiz") || kucukYazi.includes("resim") || kucukYazi.includes("görsel") || kucukYazi.includes("fotoğraf");
    
    let prompt = `Sen bir Ağ Uzmanısın. Soru: ${yazi}. Cevap: Türkçe, kısa, net ve maddeler halinde olsun.`;
    if(gorselIstendi) prompt += ` Cevabın SONUNA "||" koy ve görsel promptu (İngilizce) ekle.`;

    userParts.push({ text: prompt });

    try {
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contents: [{ parts: userParts }] })
            }
        );

        const data = await response.json();
        const loadEl = document.getElementById(loadingId);
        if(loadEl && loadEl.parentNode) loadEl.parentNode.parentNode.remove();

        if (data.error) { mesajEkle("bot", `Hata: ${data.error.message}`, "color:red"); return; }

        if (data.candidates && data.candidates[0].content) {
            const rawText = data.candidates[0].content.parts[0].text;
            let metin = rawText;
            let resimPrompt = null;

            if (rawText.includes("||")) {
                const parts = rawText.split("||");
                metin = parts[0].trim();
                resimPrompt = parts[1].trim();
            }

            // Metni Ekrana Bas (HTML ile)
            const formatliMetin = metin.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
            mesajEkle("bot", formatliMetin);
            
            // !!! BURASI KRİTİK: SESLİ OKUMA ÇAĞRISI GERİ GELDİ !!!
            // (Sadece metni okur, resim promptunu okumaz)
            window.sesliOku(metin);

            // AI GÖRSELİ (Varsa)
            if (resimPrompt) {
                const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(resimPrompt)}?width=500&height=300&nologo=true&seed=${Math.random()}`;
                mesajEkle("bot", `<div class="gorsel-kart"><img src="${url}" style="width:100%;border-radius:10px;"></div>`);
            }

            // TEKNİK KARTLAR (CSS Çizimleri)
            if (kucukYazi.includes("rj") || kucukYazi.includes("çak") || kucukYazi.includes("kablo")) {
                kucukYazi.includes("a standardı") ? kartRJ45_A() : kartRJ45();
            }
            if (kucukYazi.includes("osi")) kartOSI();
            if (kucukYazi.includes("ip") && kucukYazi.includes("sınıf")) kartIP();
        }
        window.dosyaIptal();

    } catch (err) {
        mesajEkle("bot", "Ağ hatası.", "color:red");
    }
};

// --- YARDIMCI VE KART FONKSİYONLARI ---

function mesajEkle(rol, yazi, stil = "") {
    const mesajlarEl = document.getElementById("mesajlar");
    const div = document.createElement("div");
    div.className = `mesaj-satiri ${rol}`;
    
    // ARTIK BUTON YOK, SADECE YAZI
    div.innerHTML = `<div class="message" style="${stil}">${yazi}</div>`;
    
    mesajlarEl.appendChild(div);
    mesajlarEl.scrollTop = mesajlarEl.scrollHeight;
    if(window.currentChatId) sohbetiKaydet();
}

function sohbetiKaydet() {
    if(!currentUser) return;
    const usersDB = JSON.parse(localStorage.getItem("usersDB")) || {};
    const mesajlarEl = document.getElementById("mesajlar");
    const anlikMesajlar = mesajlarEl ? mesajlarEl.innerHTML : "";
    let baslik = "Yeni Sohbet";
    const ilkMsg = mesajlarEl ? mesajlarEl.querySelector(".kullanici .message") : null;
    if(ilkMsg) baslik = ilkMsg.innerText.substring(0, 20) + "...";

    if(!usersDB[currentUser]) return;
    if(!usersDB[currentUser].chats) usersDB[currentUser].chats = {};
    
    if(window.currentChatId) {
        usersDB[currentUser].chats[window.currentChatId] = {
            title: baslik, content: anlikMesajlar, date: new Date().toLocaleString()
        };
        localStorage.setItem("usersDB", JSON.stringify(usersDB));
        gecmisiYukle(currentUser);
    }
}

function gecmisiYukle(user) {
    const list = document.getElementById("historyList");
    if(!list) return;
    list.innerHTML = "";
    const usersDB = JSON.parse(localStorage.getItem("usersDB")) || {};
    if(!usersDB[user]) return;
    const chats = usersDB[user].chats || {};
    Object.keys(chats).reverse().forEach(id => {
        const div = document.createElement("div");
        div.className = "history-item";
        div.innerHTML = `<i class="fa-regular fa-message"></i> ${chats[id].title}`;
        div.onclick = () => {
            window.currentChatId = id;
            document.getElementById("mesajlar").innerHTML = chats[id].content;
            gecmisiYukle(user);
        };
        if(id === window.currentChatId) div.style.background = "rgba(99, 102, 241, 0.4)";
        list.appendChild(div);
    });
}

// Görsel Kart Fonksiyonları (Senin Orijinal CSS Çizimlerin)
function kartRJ45() { mesajEkle("bot", `<div class="gorsel-baslik">⚡ RJ45 T568B</div><div style="display:flex;gap:3px;justify-content:center;margin-top:8px;"><div style="background:#f57c00;width:12px;height:35px;border-radius:2px;border:1px solid #fff;"></div><div style="background:#f57c00;width:12px;height:35px;border-radius:2px;"></div><div style="background:#388e3c;width:12px;height:35px;border-radius:2px;border:1px solid #fff;"></div><div style="background:#1976d2;width:12px;height:35px;border-radius:2px;"></div><div style="background:#1976d2;width:12px;height:35px;border-radius:2px;border:1px solid #fff;"></div><div style="background:#388e3c;width:12px;height:35px;border-radius:2px;"></div><div style="background:#5d4037;width:12px;height:35px;border-radius:2px;border:1px solid #fff;"></div><div style="background:#5d4037;width:12px;height:35px;border-radius:2px;"></div></div>`, "background:#0f172a; border:1px solid #334155"); }
function kartRJ45_A() { mesajEkle("bot", `<div class="gorsel-baslik">⚡ RJ45 T568A</div><div style="display:flex;gap:3px;justify-content:center;margin-top:8px;"><div style="background:#388e3c;width:12px;height:35px;border-radius:2px;border:1px solid #fff;"></div><div style="background:#388e3c;width:12px;height:35px;border-radius:2px;"></div><div style="background:#f57c00;width:12px;height:35px;border-radius:2px;border:1px solid #fff;"></div><div style="background:#1976d2;width:12px;height:35px;border-radius:2px;"></div><div style="background:#1976d2;width:12px;height:35px;border-radius:2px;border:1px solid #fff;"></div><div style="background:#f57c00;width:12px;height:35px;border-radius:2px;"></div><div style="background:#5d4037;width:12px;height:35px;border-radius:2px;border:1px solid #fff;"></div><div style="background:#5d4037;width:12px;height:35px;border-radius:2px;"></div></div>`, "background:#0f172a; border:1px solid #334155"); }
function kartOSI() { mesajEkle("bot", `<div class="gorsel-baslik">⚡ OSI Modeli</div><div style="display:grid;gap:4px;font-size:12px;margin-top:5px;text-align:center;"><div style="background:#4a148c;padding:6px;border-radius:4px;">7. Uygulama</div><div style="background:#311b92;padding:6px;border-radius:4px;">6. Sunum</div><div style="background:#1a237e;padding:6px;border-radius:4px;">5. Oturum</div><div style="background:#0d47a1;padding:6px;border-radius:4px;">4. Taşıma</div><div style="background:#01579b;padding:6px;border-radius:4px;">3. Ağ</div><div style="background:#006064;padding:6px;border-radius:4px;">2. Veri Bağlantı</div><div style="background:#004d40;padding:6px;border-radius:4px;">1. Fiziksel</div></div>`, "background:#0f172a; border:1px solid #334155"); }
function kartIP() { mesajEkle("bot", `<div class="gorsel-baslik">⚡ IPv4 Sınıfları</div><table style="width:100%;color:#ddd"><tr><td>A</td><td>1-126</td></tr><tr><td>B</td><td>128-191</td></tr><tr><td>C</td><td>192-223</td></tr></table>`, "background:#0f172a; border:1px solid #334155"); }