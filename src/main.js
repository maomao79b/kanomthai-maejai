import { db } from './firebase.js';
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';

// Navbar scroll effect
const navbar = document.getElementById('navbar');

window.addEventListener('scroll', () => {
  if (window.scrollY > 50) {
    navbar.classList.add('scrolled');
  } else {
    navbar.classList.remove('scrolled');
  }
});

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

// Smooth scroll for anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', function (e) {
    e.preventDefault();
    const targetId = this.getAttribute('href');
    if (targetId === '#') return;
    
    const targetElement = document.querySelector(targetId);
    if (targetElement) {
      window.scrollTo({
        top: targetElement.offsetTop - 80,
        behavior: 'smooth'
      });
    }
  });
});

// Intersection Observer for scroll reveal animations
const observerOptions = {
  threshold: 0.1
};

const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('reveal');
      observer.unobserve(entry.target);
    }
  });
}, observerOptions);

document.querySelectorAll('section').forEach(section => {
  section.style.opacity = '0';
  section.style.transform = 'translateY(30px)';
  section.style.transition = 'all 0.8s ease-out';
  observer.observe(section);
});

// Custom reveal logic
const style = document.createElement('style');
style.textContent = `
  section.reveal {
    opacity: 1 !important;
    transform: translateY(0) !important;
  }
`;
document.head.appendChild(style);

console.log('Kanom Thai Maejai website loaded successfully!');

// Load menus from Firestore
async function loadMenus() {
  const menuContainer = document.getElementById('menu-container');
  if (!menuContainer) return;

  try {
    const q = query(collection(db, 'menus'), where('isRecommended', '==', true));
    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      const menuSection = document.getElementById('menu');
      if (menuSection) {
          menuSection.style.display = 'none';
      }
      return;
    }

    const menus = [];
    querySnapshot.forEach((doc) => menus.push({ id: doc.id, ...doc.data() }));
    
    // Sort locally to avoid Firebase Composite Index requirement
    menus.sort((a, b) => {
        const timeA = a.createdAt ? a.createdAt.toMillis() : 0;
        const timeB = b.createdAt ? b.createdAt.toMillis() : 0;
        return timeB - timeA;
    });

    const count = menus.length;
    menuContainer.className = 'menu-grid';
    if (count === 4) {
      menuContainer.classList.add('layout-4');
    }

    let html = '';
    menus.forEach((data) => {
      html += `
        <div class="menu-card">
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
    
    menuContainer.innerHTML = html;
  } catch (error) {
    console.error("Error loading menus: ", error);
    menuContainer.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: red;">เกิดข้อผิดพลาดในการโหลดข้อมูลเมนู</p>';
  }
}

loadMenus();
