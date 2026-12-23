// Room Planner - Main JavaScript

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

        newProject.append(image, heading, description);
        projectGrid.prepend(newProject);
    }

    // Load saved projects
    let projects = [];
    fetch('/account/me',{cache:'no-store'}).then(r=>r.json()).then(async account=>{
        if(!account.email)return;
        const store=await import('./design-store.js');
        store.setOwner(account.email);
        store.listProjects().forEach(displayProject);
    }).catch(()=>{ /* No account, no saved names. */ });

    projects.forEach(project => {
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
            name: projectName,
            type: roomType
        };

        projects.push(newProject);

        // The legacy editor has no persistent scene. Keep draft names in this tab.

        displayProject(newProject);

        projectModal.style.display = "none";
        document.getElementById("projectName").value = "";

        alert("Temporary project created. Use Roomly Studio to save your design.");
    });

});
