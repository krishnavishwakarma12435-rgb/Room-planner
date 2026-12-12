import * as THREE from "three";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/controls/OrbitControls.js";

function initRoomwise() {

    const canvas = document.getElementById("roomCanvas");

    if (!canvas) {
        console.error("Room canvas not found!");
        return;
    }

    canvas.innerHTML = "";

    // SCENE
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#eaf0f7");

    // CAMERA
    const height = 440;
    const width = canvas.clientWidth || 600;

    const camera = new THREE.PerspectiveCamera(
        45,
        width / height,
        0.1,
        100
    );

    camera.position.set(10, 9, 12);

    // RENDERER
    const renderer = new THREE.WebGLRenderer({
        antialias: true
    });

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    canvas.appendChild(renderer.domElement);
    renderer.domElement.addEventListener("click", () => {
    console.log("CANVAS CLICK DETECTED!");
});
    canvas.addEventListener("click", () => {
    console.log("ROOM CONTAINER CLICKED!");
});

    // ORBIT CONTROLS
    const controls = new OrbitControls(camera, renderer.domElement);

    controls.enableDamping = true;
    controls.target.set(0, 1, 0);
    controls.maxPolarAngle = Math.PI / 2;

    // LIGHTING
    scene.add(new THREE.AmbientLight(0xffffff, 1.5));

    const sunlight = new THREE.DirectionalLight(0xffffff, 2);
    sunlight.position.set(5, 10, 5);
    sunlight.castShadow = true;
    scene.add(sunlight);

    // FLOOR
    const floor = new THREE.Mesh(
        new THREE.BoxGeometry(8, 0.2, 8),
        new THREE.MeshStandardMaterial({
            color: "#b88b60",
            roughness: 0.8
        })
    );

    floor.position.y = -0.1;
    floor.receiveShadow = true;
    scene.add(floor);

    // BACK WALL
    const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(8, 5, 0.15),
        new THREE.MeshStandardMaterial({
            color: "#e4e9f0"
        })
    );

    backWall.position.set(0, 2.4, -4);
    scene.add(backWall);

    // LEFT WALL
    const leftWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 5, 8),
        new THREE.MeshStandardMaterial({
            color: "#d3deec"
        })
    );

    leftWall.position.set(-4, 2.4, 0);
    scene.add(leftWall);

    // MATERIALS
    const wood = new THREE.MeshStandardMaterial({
        color: "#80502e",
        roughness: 0.7
    });

    const lightWood = new THREE.MeshStandardMaterial({
        color: "#b98553"
    });

    const blue = new THREE.MeshStandardMaterial({
        color: "#547c9e"
    });

    const cream = new THREE.MeshStandardMaterial({
        color: "#eee1c9"
    });

    const green = new THREE.MeshStandardMaterial({
        color: "#34834b"
    });

    // FURNITURE ARRAY
    const furniture = [];
    let furnitureCount = 0;

    // SELECTION VARIABLES
    let selectedObject = null;
    let isDragging = false;

    // CREATE BOX
    function box(group, w, h, d, material, x, y, z) {

        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            material
        );

        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        group.add(mesh);

        return mesh;
    }

    // CREATE CYLINDER
    function cylinder(group, radiusTop, radiusBottom, height, material, x, y, z) {

        const mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(
                radiusTop,
                radiusBottom,
                height,
                24
            ),
            material
        );

        mesh.position.set(x, y, z);
        mesh.castShadow = true;

        group.add(mesh);

        return mesh;
    }

    // PLACE FURNITURE
    function placeFurniture(group) {

        const positions = [
            [1, 0, 1],
            [2, 0, -1],
            [-1, 0, 1],
            [1, 0, -2],
            [-2, 0, -1],
            [0, 0, 2],
            [-2, 0, 2]
        ];

        const position = positions[
            furnitureCount % positions.length
        ];

        group.position.set(
            position[0],
            position[1],
            position[2]
        );

        scene.add(group);
        furniture.push(group);

        furnitureCount++;
    }

    // CHAIR
    function addChair() {

        const group = new THREE.Group();

        box(group, 1.5, 0.18, 1.5, blue, 0, 1.3, 0);
        box(group, 1.5, 1.3, 0.16, wood, 0, 2, -0.65);

        [-0.6, 0.6].forEach(x => {
            [-0.6, 0.6].forEach(z => {
                box(group, 0.14, 1.2, 0.14, wood, x, 0.6, z);
            });
        });

        placeFurniture(group);
    }

    // TABLE
    function addTable() {

        const group = new THREE.Group();

        box(group, 2.5, 0.18, 1.8, lightWood, 0, 1.5, 0);

        [-1, 1].forEach(x => {
            [-0.7, 0.7].forEach(z => {
                box(group, 0.15, 1.5, 0.15, wood, x, 0.75, z);
            });
        });

        placeFurniture(group);
    }

    // SOFA
    function addSofa() {

        const group = new THREE.Group();

        box(group, 3, 0.6, 1.3, blue, 0, 0.7, 0);
        box(group, 3, 1.3, 0.25, blue, 0, 1.3, -0.55);

        [-0.9, 0, 0.9].forEach(x => {
            box(group, 0.85, 0.2, 1, cream, x, 1.1, 0.1);
        });

        [-1.5, 1.5].forEach(x => {
            box(group, 0.3, 0.8, 1.3, blue, x, 1, 0);
        });

        placeFurniture(group);
    }

    // BED
    function addBed() {

        const group = new THREE.Group();

        box(group, 3, 0.35, 3.5, wood, 0, 0.55, 0);
        box(group, 2.85, 0.3, 3.3, cream, 0, 0.88, 0);

        box(group, 1, 0.25, 0.7, blue, -0.65, 1.15, -1.1);
        box(group, 1, 0.25, 0.7, blue, 0.65, 1.15, -1.1);

        box(group, 3, 1.2, 0.2, wood, 0, 1.1, -1.85);

        [-1.3, 1.3].forEach(x => {
            [-1.5, 1.5].forEach(z => {
                box(group, 0.18, 0.5, 0.18, wood, x, 0.25, z);
            });
        });

        placeFurniture(group);
    }

    // WARDROBE
    function addWardrobe() {

        const group = new THREE.Group();

        box(group, 2.2, 3.2, 1, wood, 0, 1.6, 0);

        box(group, 1.05, 3, 0.08, lightWood, -0.55, 1.6, 0.55);
        box(group, 1.05, 3, 0.08, lightWood, 0.55, 1.6, 0.55);

        cylinder(group, 0.05, 0.05, 0.12, cream, -0.08, 1.6, 0.63);
        cylinder(group, 0.05, 0.05, 0.12, cream, 0.08, 1.6, 0.63);

        placeFurniture(group);
    }

    // LAMP
    function addLamp() {

        const group = new THREE.Group();

        const metal = new THREE.MeshStandardMaterial({
            color: "#555555",
            metalness: 0.6,
            roughness: 0.4
        });

        const lampShade = new THREE.MeshStandardMaterial({
            color: "#f5d58a",
            emissive: "#d49b36",
            emissiveIntensity: 0.25
        });

        cylinder(group, 0.45, 0.45, 0.15, metal, 0, 0.08, 0);
        cylinder(group, 0.06, 0.06, 2.2, metal, 0, 1.2, 0);
        cylinder(group, 0.65, 0.3, 0.7, lampShade, 0, 2.5, 0);

        placeFurniture(group);
    }

    // PLANT
    function addPlant() {

        const group = new THREE.Group();

        const pot = new THREE.MeshStandardMaterial({
            color: "#b65f3b"
        });

        cylinder(group, 0.55, 0.4, 0.9, pot, 0, 0.45, 0);
        cylinder(group, 0.45, 0.45, 0.08, wood, 0, 0.92, 0);
        cylinder(group, 0.06, 0.08, 1.3, green, 0, 1.55, 0);

        const leafPositions = [
            [0.5, 1.8, 0],
            [-0.5, 1.8, 0],
            [0, 2.1, 0.5],
            [0, 2.1, -0.5],
            [0.3, 2.4, 0.2],
            [-0.3, 2.4, -0.2]
        ];

        leafPositions.forEach(position => {

            const leaf = new THREE.Mesh(
                new THREE.SphereGeometry(0.45, 16, 16),
                green
            );

            leaf.position.set(...position);
            leaf.scale.set(1, 0.65, 1);

            group.add(leaf);
        });

        placeFurniture(group);
    }

    // ADD BUTTONS
    document.getElementById("addChair")?.addEventListener("click", addChair);
    document.getElementById("addTable")?.addEventListener("click", addTable);
    document.getElementById("addSofa")?.addEventListener("click", addSofa);
    document.getElementById("addBed")?.addEventListener("click", addBed);
    document.getElementById("addWardrobe")?.addEventListener("click", addWardrobe);
    document.getElementById("addLamp")?.addEventListener("click", addLamp);
    document.getElementById("addPlant")?.addEventListener("click", addPlant);

    // RAYCASTER
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const dragPlane = new THREE.Plane(
        new THREE.Vector3(0, 1, 0),
        0
    );

    const dragPoint = new THREE.Vector3();
    const dragOffset = new THREE.Vector3();

    // POINTER POSITION
    function updatePointer(event) {

        const rect = renderer.domElement.getBoundingClientRect();

        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    }

    // SELECT FURNITURE
    renderer.domElement.style.pointerEvents = "auto";
    renderer.domElement.style.position = "relative";
    renderer.domElement.style.zIndex = "10";

    console.log("Renderer ready:", renderer.domElement);
    renderer.domElement.addEventListener("pointerdown", event => {
    console.log("3D room clicked!");

    updatePointer(event);

        raycaster.setFromCamera(pointer, camera);

        const hits = raycaster.intersectObjects(furniture, true);

        if (hits.length === 0) {
            selectedObject = null;
            return;
        }

        let object = hits[0].object;

        while (object.parent && object.parent !== scene) {
            object = object.parent;
        }

        selectedObject = object;
        console.log("Furniture selected:", selectedObject);

        if (raycaster.ray.intersectPlane(dragPlane, dragPoint)) {

            dragOffset.set(
                selectedObject.position.x - dragPoint.x,
                0,
                selectedObject.position.z - dragPoint.z
            );

            isDragging = true;
            controls.enabled = false;

            renderer.domElement.setPointerCapture(event.pointerId);
        }
    });

    // MOVE FURNITURE
    renderer.domElement.addEventListener("pointermove", event => {

        if (!isDragging || !selectedObject) return;

        updatePointer(event);

        raycaster.setFromCamera(pointer, camera);

        if (raycaster.ray.intersectPlane(dragPlane, dragPoint)) {

            selectedObject.position.x = THREE.MathUtils.clamp(
                dragPoint.x + dragOffset.x,
                -2.8,
                2.8
            );

            selectedObject.position.z = THREE.MathUtils.clamp(
                dragPoint.z + dragOffset.z,
                -2.8,
                2.8
            );
        }
    });

    // STOP DRAGGING
    function stopDragging() {

        isDragging = false;
        controls.enabled = true;
    }

    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);

    // ROTATE LEFT
    document.getElementById("rotateLeft")?.addEventListener("click", () => {

        if (!selectedObject) {
            alert("Please select a furniture first!");
            return;
        }

        selectedObject.rotation.y -= Math.PI / 4;
    });

    // ROTATE RIGHT
    document.getElementById("rotateRight")?.addEventListener("click", () => {

        if (!selectedObject) {
            alert("Please select a furniture first!");
            return;
        }

        selectedObject.rotation.y += Math.PI / 4;
    });

    // DELETE FURNITURE
    document.getElementById("deleteFurniture")?.addEventListener("click", () => {

        if (!selectedObject) {
            alert("Please select a furniture first!");
            return;
        }

        scene.remove(selectedObject);

        const index = furniture.indexOf(selectedObject);

        if (index !== -1) {
            furniture.splice(index, 1);
        }

        selectedObject = null;
    });

    // RESET ROOM
    document.getElementById("resetRoom")?.addEventListener("click", () => {

        furniture.forEach(item => scene.remove(item));

        furniture.length = 0;
        furnitureCount = 0;
        selectedObject = null;
        isDragging = false;
        controls.enabled = true;
    });

    // RESPONSIVE
    window.addEventListener("resize", () => {

        const newWidth = canvas.clientWidth;

        if (!newWidth) return;

        camera.aspect = newWidth / height;
        camera.updateProjectionMatrix();

        renderer.setSize(newWidth, height);
    });

    // ANIMATION
    function animate() {

        requestAnimationFrame(animate);

        controls.update();
        renderer.render(scene, camera);
    }

    animate();

    console.log("Roomwise 3D Furniture Library Ready!");
}

// INITIALIZE
if (document.readyState === "loading") {

    document.addEventListener("DOMContentLoaded", initRoomwise);

} else {

    initRoomwise();
}
