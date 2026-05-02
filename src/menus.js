import { db } from './firebase.js';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';

// Mobile Nav Toggle
const navToggle = document.getElementById('nav-toggle');
const navLinks = document.querySelector('.nav-links');

if (navToggle && navLinks) {
  navToggle.addEventListener('click', () => {
    navLinks.classList.toggle('active');
    // Change icon between bars and times
    const icon = navToggle.querySelector('i');
    if (navLinks.classList.contains('active')) {
      icon.classList.remove('fa-bars');
      icon.classList.add('fa-times');
    } else {
      icon.classList.remove('fa-times');
      icon.classList.add('fa-bars');
    }
  });

  // Close menu when clicking a link
  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('active');
      const icon = navToggle.querySelector('i');
      icon.classList.remove('fa-times');
      icon.classList.add('fa-bars');
    });
  });
}


async function loadAllMenus() {
  const container = document.getElementById('all-menus-container');
  if (!container) return;

  try {
    const q = query(collection(db, 'menus'), orderBy('createdAt', 'asc'));
    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      container.innerHTML = '<p style="text-align: center; color: var(--text-muted);">ยังไม่มีข้อมูลเมนูในระบบ</p>';
      return;
    }

    // Keep track of all menus and unique categories
    const allMenus = [];
    const categorySet = new Set();
    
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      allMenus.push(data);
      const cat = data.category || 'อื่นๆ';
      categorySet.add(cat);
    });

    const specialCat = 'ขนมไทยมงคล 9 ชนิด';
    const catKeys = Array.from(categorySet).filter(k => k !== specialCat);
    
    // Create filter buttons
    const filterContainer = document.getElementById('filter-container');
    if (filterContainer) {
        let filterHtml = `<button class="filter-btn active" data-filter="all">ทั้งหมด</button>`;
        const allKeys = [];
        if (categorySet.has(specialCat)) allKeys.push(specialCat);
        catKeys.forEach(k => allKeys.push(k));
        
        allKeys.forEach(k => {
            filterHtml += `<button class="filter-btn" data-filter="${k}">${k}</button>`;
        });
        filterContainer.innerHTML = filterHtml;

        // Add filter events
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                
                const filterValue = e.target.getAttribute('data-filter');
                document.querySelectorAll('.menu-card').forEach(card => {
                    if (filterValue === 'all') {
                        card.style.display = ''; // Reset to default CSS
                    } else {
                        if (card.getAttribute('data-category') === filterValue) {
                            card.style.display = '';
                        } else {
                            card.style.display = 'none';
                        }
                    }
                });
            });
        });
    }

    // Sort the allMenus array so that "ขนมไทยมงคล 9 ชนิด" appears first
    allMenus.sort((a, b) => {
        const catA = a.category || 'อื่นๆ';
        const catB = b.category || 'อื่นๆ';
        if (catA === specialCat && catB !== specialCat) return -1;
        if (catB === specialCat && catA !== specialCat) return 1;
        return 0; 
    });

    let itemsHtml = '';
    allMenus.forEach(data => {
        const cat = data.category || 'อื่นๆ';
        const specialClass = (cat === specialCat) ? ' card-มงคล' : '';
        itemsHtml += `
        <div class="menu-card${specialClass}" data-category="${cat}">
            <div class="menu-card-img">
                <img src="${data.imageBase64}" alt="${data.name}">
            </div>
            <div class="menu-card-content">
                <h3>${data.name}</h3>
                <p>${data.description}</p>
            </div>
        </div>
        `;
    });

    container.innerHTML = `
        <div class="menu-grid">
            ${itemsHtml}
        </div>
    `;

  } catch (error) {
    console.error("Error loading menus: ", error);
    container.innerHTML = '<p style="text-align: center; color: red;">เกิดข้อผิดพลาดในการโหลดข้อมูลเมนู</p>';
  }
}

loadAllMenus();
