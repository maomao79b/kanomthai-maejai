import { db } from './firebase.js';
import { collection, addDoc, getDocs, deleteDoc, doc, updateDoc, orderBy, query, serverTimestamp } from 'firebase/firestore';

const form = document.getElementById('addMenuForm');
const loading = document.getElementById('loading');
const submitBtn = document.getElementById('submitBtn');
const cancelBtn = document.getElementById('cancelBtn');
const adminMenuList = document.getElementById('admin-menu-list');

let editingId = null;
let menusData = {};
let currentImageBase64 = null;

// --- Menu Management ---
async function loadMenus() {
    try {
        const q = query(collection(db, 'menus'), orderBy('createdAt', 'desc'));
        const querySnapshot = await getDocs(q);
        
        if (querySnapshot.empty) {
            adminMenuList.innerHTML = '<tr><td colspan="4" style="text-align:center;">ยังไม่มีข้อมูลเมนู</td></tr>';
            return;
        }

        let html = '';
        menusData = {}; 
        querySnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            menusData[docSnap.id] = data; 
            const recommendedBadge = data.isRecommended ? '<br><span style="font-size:0.8rem; background:var(--secondary); color:var(--primary); padding:2px 5px; border-radius:4px; margin-top: 5px; display: inline-block;">เมนูแนะนำ</span>' : '';
            html += `
                <tr>
                    <td><img src="${data.imageBase64}" class="preview" alt="preview" style="cursor: pointer;" onclick="openImageModal('${data.imageBase64}')"></td>
                    <td><strong>${data.name}</strong> ${recommendedBadge}</td>
                    <td>${data.category || '-'}</td>
                    <td>${data.description}</td>
                    <td>
                        <button class="btn-warning edit-btn" data-id="${docSnap.id}">แก้ไข</button>
                        <button class="btn-danger delete-btn" data-id="${docSnap.id}">ลบ</button>
                    </td>
                </tr>
            `;
        });
        
        adminMenuList.innerHTML = html;

        document.querySelectorAll('.edit-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = e.target.getAttribute('data-id');
                enterEditMode(id);
            });
        });

        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const id = e.target.getAttribute('data-id');
                if (confirm('คุณต้องการลบเมนูนี้ใช่หรือไม่?')) {
                    await deleteMenu(id);
                }
            });
        });

    } catch (error) {
        console.error("Error loading menus:", error);
        if (adminMenuList) adminMenuList.innerHTML = '<tr><td colspan="4" style="text-align:center;color:red;">เกิดข้อผิดพลาดในการโหลดข้อมูล</td></tr>';
    }
}

function optimizeImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (e) => {
            const img = new Image();
            img.src = e.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                const max_size = 1200; // เพิ่มความละเอียดจาก 800 เป็น 1200

                if (width > height) {
                    if (width > max_size) {
                        height *= max_size / width;
                        width = max_size;
                    }
                } else {
                    if (height > max_size) {
                        width *= max_size / height;
                        height = max_size;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                
                // ปรับแต่งให้ภาพคมชัดขึ้น
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                
                ctx.drawImage(img, 0, 0, width, height);
                
                // เปลี่ยนจาก jpeg เป็น webp เพื่อคุณภาพที่ดีกว่าในขนาดไฟล์ที่เล็กลง
                let quality = 0.8;
                let dataUrl = canvas.toDataURL('image/webp', quality);
                
                // ตรวจสอบขนาดไม่ให้เกิน 1MB (ขีดจำกัดของ Firestore)
                // ถ้าเกินให้ลดคุณภาพลงเล็กน้อย
                if (dataUrl.length > 1000000) {
                    dataUrl = canvas.toDataURL('image/webp', 0.6);
                }
                
                resolve(dataUrl);
            };
            img.onerror = reject;
        };
        reader.onerror = reject;
    });
}

function enterEditMode(id) {
    const data = menusData[id];
    if (!data) return;

    editingId = id;
    currentImageBase64 = data.imageBase64;

    document.getElementById('name').value = data.name;
    document.getElementById('category').value = data.category || '';
    document.getElementById('isRecommended').checked = data.isRecommended || false;
    document.getElementById('description').value = data.description;
    
    document.getElementById('image').value = ''; 
    document.getElementById('image-hint').style.display = 'block';
    document.getElementById('image-hint').style.marginTop = '0.5rem';

    submitBtn.innerText = 'บันทึกการแก้ไข';
    cancelBtn.style.display = 'inline-block';

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

if (cancelBtn) {
    cancelBtn.addEventListener('click', () => {
        form.reset();
        editingId = null;
        currentImageBase64 = null;
        document.getElementById('image-hint').style.display = 'none';
        submitBtn.innerText = 'เพิ่มเมนูใหม่';
        cancelBtn.style.display = 'none';
    });
}

if (form) {
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const name = document.getElementById('name').value;
        const category = document.getElementById('category').value;
        const isRecommended = document.getElementById('isRecommended').checked;
        const description = document.getElementById('description').value;
        const fileInput = document.getElementById('image');
        
        if (!category) {
            alert('กรุณาเลือกหมวดหมู่');
            return;
        }

        if (!editingId && fileInput.files.length === 0) {
            alert('กรุณาเลือกรูปภาพ');
            return;
        }

        submitBtn.disabled = true;
        loading.style.display = 'block';

        try {
            let finalImageBase64 = currentImageBase64;
            
            if (fileInput.files.length > 0) {
                const file = fileInput.files[0];
                finalImageBase64 = await optimizeImage(file);
            }
            
            const payload = {
                name: name,
                category: category,
                isRecommended: isRecommended,
                description: description,
                imageBase64: finalImageBase64
            };

            if (editingId) {
                await updateDoc(doc(db, 'menus', editingId), payload);
                alert('อัปเดตข้อมูลสำเร็จ!');
            } else {
                payload.createdAt = serverTimestamp();
                await addDoc(collection(db, 'menus'), payload);
                alert('เพิ่มเมนูสำเร็จ!');
            }
            
            form.reset();
            editingId = null;
            currentImageBase64 = null;
            document.getElementById('image-hint').style.display = 'none';
            submitBtn.innerText = 'เพิ่มเมนูใหม่';
            cancelBtn.style.display = 'none';

            await loadMenus(); 
        } catch (error) {
            console.error("Error adding document: ", error);
            alert('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
        } finally {
            submitBtn.disabled = false;
            loading.style.display = 'none';
        }
    });
}

async function deleteMenu(id) {
    try {
        await deleteDoc(doc(db, "menus", id));
        alert('ลบเมนูสำเร็จ');
        await loadMenus(); 
    } catch (error) {
        console.error("Error deleting document: ", error);
        alert('เกิดข้อผิดพลาดในการลบข้อมูล');
    }
}

// --- Auth Check ---
const loginOverlay = document.getElementById('login-overlay');
const adminContent = document.getElementById('admin-content');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('login-error');
const logoutBtn = document.getElementById('logoutBtn');

function checkAuth() {
    if (sessionStorage.getItem('isAdminLoggedIn') === 'true') {
        if (loginOverlay) loginOverlay.style.display = 'none';
        if (adminContent) adminContent.style.display = 'block';
        loadMenus(); 
        loadCategories(); 
    } else {
        if (loginOverlay) loginOverlay.style.display = 'flex';
        if (adminContent) adminContent.style.display = 'none';
    }
}

if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const user = document.getElementById('username').value;
        const pass = document.getElementById('password').value;

        if (user === 'joeadm2539' && pass === 'joeadm2539') {
            sessionStorage.setItem('isAdminLoggedIn', 'true');
            loginError.style.display = 'none';
            checkAuth();
            document.getElementById('username').value = '';
            document.getElementById('password').value = '';
        } else {
            loginError.style.display = 'block';
        }
    });
}

if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        sessionStorage.removeItem('isAdminLoggedIn');
        checkAuth();
    });
}

// Initial Auth Check
checkAuth();

// --- Category Management ---
const addCategoryForm = document.getElementById('addCategoryForm');
const adminCategoryList = document.getElementById('admin-category-list');
const categorySelect = document.getElementById('category');

// Delete Category
window.deleteCategory = async function(id) {
    if (confirm('คุณต้องการลบหมวดหมู่นี้ใช่หรือไม่?')) {
        try {
            await deleteDoc(doc(db, "categories", id));
            loadCategories(); // Reload
        } catch (error) {
            console.error("Error deleting category: ", error);
            alert('เกิดข้อผิดพลาดในการลบหมวดหมู่');
        }
    }
};

async function loadCategories() {
    try {
        const q = query(collection(db, 'categories'), orderBy('createdAt', 'asc'));
        const querySnapshot = await getDocs(q);
        
        let categories = [];
        
        if (querySnapshot.empty) {
            const initialCategories = ['ประเภทนึ่ง', 'ประเภทกวน', 'ประเภทเชื่อม', 'ประเภททอด', 'ประเภทต้ม', 'ประเภทอบและผิง', 'ขนมไทยมงคล 9 ชนิด'];
            for (const cat of initialCategories) {
                const docRef = await addDoc(collection(db, 'categories'), {
                    name: cat,
                    createdAt: serverTimestamp()
                });
                categories.push({ id: docRef.id, name: cat });
            }
        } else {
            querySnapshot.forEach((docSnap) => {
                categories.push({ id: docSnap.id, name: docSnap.data().name });
            });
        }

        let tableHtml = '';
        if (categories.length === 0) {
            tableHtml = '<tr><td colspan="2" style="text-align:center;">ยังไม่มีหมวดหมู่</td></tr>';
        } else {
            categories.forEach(cat => {
                tableHtml += `
                    <tr>
                        <td>${cat.name}</td>
                        <td><button class="btn-danger" onclick="deleteCategory('${cat.id}')">ลบ</button></td>
                    </tr>
                `;
            });
        }
        if (adminCategoryList) adminCategoryList.innerHTML = tableHtml;

        let selectHtml = '<option value="" disabled selected>-- เลือกหมวดหมู่ --</option>';
        categories.forEach(cat => {
            selectHtml += `<option value="${cat.name}">${cat.name}</option>`;
        });
        const currentSelection = categorySelect ? categorySelect.value : '';
        if (categorySelect) {
            categorySelect.innerHTML = selectHtml;
            if (currentSelection) categorySelect.value = currentSelection;
        }

    } catch (error) {
        console.error("Error loading categories:", error);
    }
}

if (addCategoryForm) {
    addCategoryForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const catNameInput = document.getElementById('newCategoryName');
        const catName = catNameInput.value.trim();
        const submitCatBtn = document.getElementById('submitCatBtn');
        
        if (!catName) return;
        
        submitCatBtn.disabled = true;
        submitCatBtn.innerText = 'กำลังเพิ่ม...';

        try {
            await addDoc(collection(db, 'categories'), {
                name: catName,
                createdAt: serverTimestamp()
            });
            catNameInput.value = '';
            loadCategories();
        } catch (error) {
            console.error("Error adding category: ", error);
            alert('เกิดข้อผิดพลาดในการเพิ่มหมวดหมู่');
        } finally {
            submitCatBtn.disabled = false;
            submitCatBtn.innerText = 'เพิ่มหมวดหมู่';
        }
    });
}

// --- Image Modal Logic ---
const imageModal = document.getElementById('image-modal');
const modalImg = document.getElementById('modal-img');

window.openImageModal = function(src) {
    if (imageModal && modalImg) {
        modalImg.src = src;
        imageModal.style.display = 'flex';
    }
};

if (imageModal) {
    imageModal.addEventListener('click', () => {
        imageModal.style.display = 'none';
        modalImg.src = '';
    });
}
