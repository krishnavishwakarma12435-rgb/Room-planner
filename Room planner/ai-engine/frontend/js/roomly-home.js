
import './design-store.js';

document.addEventListener("DOMContentLoaded", () => {

    console.log("Room Planner is running!");

    const navLinks = document.querySelectorAll(".nav-link");

    navLinks.forEach(link => {
        link.addEventListener("click", () => {
            navLinks.forEach(item => item.classList.remove("active"));
            link.classList.add("active");
        });
    });

    const createBtn = document.getElementById("createProjectBtn");
    const projectModal = document.getElementById("projectModal");
    const saveBtn = document.getElementById("saveProjectBtn");
    const cancelBtn = document.getElementById("cancelProjectBtn");
    const projectGrid = document.getElementById("projectGrid");

    // Display project card
    function displayProject(project) {
        const newProject = document.createElement("article");
        newProject.className = "project-card";

        const image = document.createElement("div");
        image.className = "project-image";
        image.textContent = "🏠";

        const heading = document.createElement("h3");
        heading.textContent = project.name;

        const description = document.createElement("p");
        description.textContent = project.type + " | Created";

        const open=document.createElement('button');open.textContent='Open design';open.className='tool-btn';open.onclick=()=>{window.dispatchEvent(new CustomEvent('roomly:open',{detail:project}));document.getElementById('editor').scrollIntoView({behavior:'smooth'});};newProject.append(image, heading, description,open);
        projectGrid.prepend(newProject);
    }

    // Load saved projects
    // The studio owns the account-specific project list.
    const projects = [];

    projects.forEach(project => {
        project.id ||= crypto.randomUUID();
        displayProject(project);
    });

    // Open modal
    createBtn.addEventListener("click", () => {
        projectModal.style.display = "flex";
    });

    // Close modal
    cancelBtn.addEventListener("click", () => {
        projectModal.style.display = "none";
    });

    // Save new project
    saveBtn.addEventListener("click", () => {

        const projectName = document.getElementById("projectName").value.trim();
        const roomType = document.getElementById("roomType").value;

        if (!projectName) {
            alert("Please enter project name!");
            return;
        }

        const newProject = {
            id: crypto.randomUUID(),
            name: projectName,
            type: roomType
        };

        projects.push(newProject);

        window.dispatchEvent(new CustomEvent('roomly:open',{detail:newProject}));


        projectModal.style.display = "none";
        document.getElementById("projectName").value = "";

        document.getElementById('editor').scrollIntoView();
    });

});
