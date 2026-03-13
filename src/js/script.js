require('../css/style.css');

const DUMMY_DESCRIPTION = "Aliquam at lectus felis. Aliquam vitae tortor sed mi ultricies finibus. Ut lobortis, ipsum a accumsan aliquam, urna neque lobortis neque, varius rutrum tellus arcu vitae arcu. Fusce ultrices a eros vitae elementum. Aenean et neque ut odio tempus vehicula. Maecenas ac sollicitudin enim. Donec congue finibus ligula quis luctus.";
const DUMMY_IMAGE = "https://placehold.co/600x400/e7e5e4/a8a29e";

// Fetch relative to the compiled index.html location
fetch('data-extended.json')
    .then(res => res.json())
    .then(data => { initGraph(data); initDashboard(data); })
    .catch(err => {
        console.error("Error loading data:", err);
        const div = document.createElement('div');
        Object.assign(div.style, { position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', background: '#ffcccc', padding: '20px', color: '#900' });
        div.innerText = "Error loading 'data-extended.json'. Please use a local server.";
        document.body.appendChild(div);
    });

function initGraph(data) {
    const nodes = [], links = [];

    // Add central invisible root to pull categories together
    const rootId = 'Root';
    nodes.push({ id: rootId, name: '', group: 'Root', color: 'rgba(0,0,0,0)', val: 0.1, info: '', count: 0, isHub: true });

    // Convert data-extended.json object format to iterable
    const categories = Object.keys(data).map(key => ({
        category: key,
        ...data[key]
    }));

    categories.forEach(g => {
        // Calculate total patients for category by summing across all animals in subcategories
        const total = g.subcategories.reduce((sum, sub) => sum + sub.animals.reduce((s, p) => s + p.count, 0), 0);
        // Calculate total Unique Species
        const speciesCount = g.subcategories.reduce((sum, sub) => sum + sub.animals.length, 0);

        const catId = `Category-${g.category}`;
        nodes.push({ id: catId, name: g.category, group: "Category", color: '#44403c', val: 6, info: `Species: ${speciesCount} | Total Patients: ${total}`, count: speciesCount, totalPatients: total, isHub: true, tooltipText: `${g.category}, Category, Count: ${total}`, breadcrumb: `Category > ${g.category}` });

        // Link root to category
        links.push({ source: rootId, target: catId, color: 'rgba(0,0,0,0)' });

        g.subcategories.forEach(sub => {
            const subcatName = sub.name;
            const subcatId = `Subcat-${g.category}-${subcatName}`;

            const subcatCount = sub.animals.reduce((s, p) => s + p.count, 0);

            // Subcategory Node
            nodes.push({ id: subcatId, name: subcatName, group: "Subcategory", color: '#78716c', val: 3, info: `Subcategory: ${subcatName} | Total: ${subcatCount}<br><i>${sub.scientific_name}</i>`, count: subcatCount, totalPatients: subcatCount, isHub: true, tooltipText: `${subcatName}, ${g.category} > ${subcatName}, Count: ${subcatCount}`, breadcrumb: `${g.category} > ${subcatName}` });

            // Link Category to Subcategory
            links.push({ source: catId, target: subcatId, color: '#d6d3d1' });

            // Link Subcategory to Individual Patients
            sub.animals.forEach(p => {
                const nodeSize = p.count === 1 ? 0.2 : (Math.log1p(p.count) * 1.25);

                // If description/lorem ipsum is added later to patient, map it here
                const pDesc = p.description || DUMMY_DESCRIPTION;

                nodes.push({
                    id: p.name,
                    name: p.name,
                    group: "Patient",
                    color: '#d6d3d1',
                    val: nodeSize,
                    info: pDesc,
                    count: p.count,
                    img: p.image || null,
                    tooltipText: `${p.name}, ${g.category} > ${subcatName}, Count: ${p.count}`,
                    breadcrumb: `${g.category} > ${subcatName}`
                });

                links.push({ source: subcatId, target: p.name, color: '#d6d3d1' });
            });
        });
    });

    const c = document.getElementById('graph-container');
    const Graph = ForceGraph3D()(c)
        .width(c.clientWidth)
        .height(c.clientHeight)
        .graphData({ nodes, links })
        .nodeLabel(n => {
            if (window.innerWidth >= 1024 || !n.tooltipText) return '';
            return `<div style="background:rgba(255,255,255,0.95);color:#333;padding:8px 12px;border:1px solid #ccc;font-family:sans-serif;box-shadow:0 4px 6px rgba(0,0,0,0.1);text-align:center;border-left:5px solid ${n.color}"><div style="font-weight:500;font-size:13px">${n.tooltipText}</div></div>`;
        })
        .nodeColor('color')
        .nodeVal('val')
        .nodeResolution(16)
        .nodeOpacity(1)
        .linkOpacity(0.4)
        .linkColor(l => l.color)
        .linkWidth(0.5)
        .backgroundColor('#e7e5e4')
        // Removing linkDirectionalParticles for pulse effect
        // Using built-in natural forces to get network-like overlap:
        .d3Force('link', d3.forceLink().distance(d => {
            if (d.source.id === 'Root') return 15; // Categories close to one another (via root)
            if (d.source.group === "Category") return 15; // Subcategories close to categories
            if (d.source.group === "Subcategory") return 45; // Species spread out from subcategories
            return 10;
        }))
        .d3Force('charge', d3.forceManyBody().strength(-8)) // Heavily reduced charge so they cluster tighter and overlap like a network
        .d3Force('center', d3.forceCenter(0, 0, 0))
        .d3VelocityDecay(0.6) // Increases friction making nodes less bouncy/elastic when dragged
        .onNodeHover(n => { c.style.cursor = n ? 'pointer' : null; updateInfoPanel(n); })
        // Returning null completely disables the internal node click reorientation behavior
        .onNodeClick(null)
        .showNavInfo(false);

    // Completely disable pointer zooming on the canvas DOM element
    c.addEventListener('wheel', e => e.stopPropagation(), { passive: false });
    c.addEventListener('dblclick', e => e.stopPropagation());

    // Initial positioning and max zoom restrictions
    setTimeout(() => {
        Graph.cameraPosition({ x: 0, y: 0, z: 250 });
        Graph.zoomToFit(800, 20);

        const controls = Graph.controls();
        controls.enableZoom = false; // Disable zooming entirely via ThreeJS TrackballControls
        controls.noZoom = true; // Fallback for older versions
        controls.enablePan = false; // Disable panning (User can only rotate)
        controls.noPan = true; // Fallback for older versions
    }, 1000);

    window.addEventListener('resize', () => { Graph.width(c.clientWidth); Graph.height(c.clientHeight); });
}

function initDashboard(data) { drawPieChart(data); drawTable(data); }

function drawPieChart(data) {
    const categories = Object.keys(data).map(key => ({
        label: key,
        value: data[key].subcategories.reduce((sum, sub) => sum + sub.animals.reduce((s, p) => s + p.count, 0), 0),
        color: key === 'Birds' ? '#E91E63' : (key === 'Mammals' ? '#2196F3' : (key === 'Reptiles' ? '#FF9800' : '#4CAF50')) // Polyfill colors
    }));

    const w = 300, h = 300, r = Math.min(w, h) / 2;
    // Clear out pie chart inside just in case it's redrawing.
    const pieContainer = document.getElementById("pie-chart");
    if (pieContainer) pieContainer.innerHTML = '';

    const svg = d3.select("#pie-chart").append("svg").attr("width", w).attr("height", h).append("g").attr("transform", `translate(${w / 2},${h / 2})`);
    const pie = d3.pie().value(d => d.value);
    const arc = d3.arc().innerRadius(60).outerRadius(r);
    const labelArc = d3.arc().innerRadius(r - 40).outerRadius(r - 40);
    const arcs = svg.selectAll("arc").data(pie(categories)).enter().append("g").attr("class", "arc");
    arcs.append("path").attr("d", arc).attr("fill", d => d.data.color).attr("stroke", "white").style("stroke-width", "2px");
    arcs.append("text").attr("transform", d => `translate(${labelArc.centroid(d)})`).attr("text-anchor", "middle").text(d => d.data.value).style("fill", "#fff").style("font-size", "12px").style("font-weight", "bold");
}

function drawTable(data) {
    const div = document.getElementById('species-table');
    let all = [];

    Object.keys(data).forEach(catKey => {
        const catColor = catKey === 'Birds' ? '#E91E63' : (catKey === 'Mammals' ? '#2196F3' : (catKey === 'Reptiles' ? '#FF9800' : '#4CAF50'));
        data[catKey].subcategories.forEach(sub => {
            sub.animals.forEach(p => {
                all.push({ ...p, category: catKey, catColor: catColor });
            });
        });
    });

    all.sort((a, b) => b.count - a.count);
    div.innerHTML = `<table><thead><tr><th>Species</th><th>Category</th><th>Count</th></tr></thead><tbody>${all.map(p => `<tr><td style="font-weight:500">${p.name}</td><td><span style="color:${p.catColor};font-weight:bold">${p.category}</span></td><td>${p.count}</td></tr>`).join('')}</tbody></table>`;
}

const infoPanel = document.getElementById("info-panel");
const sidebarDefault = document.getElementById("sidebar-default");
const speciesName = document.getElementById("species-name");
const catNestedName = document.getElementById("cat-nested-name");
const animalCount = document.getElementById("animal-count");
const animalInfo = document.getElementById("animal-info");
const animalPhoto = document.getElementById("animal-photo");
const proxyFallbackText = document.getElementById("proxy-fallback-text");

function updateInfoPanel(n) {
    if (n && n.group !== 'Root') {
        if (sidebarDefault) sidebarDefault.style.display = "none";
        infoPanel.style.display = "block";
        infoPanel.style.opacity = "1";

        speciesName.innerText = n.name;
        catNestedName.innerText = n.breadcrumb || "Unknown";

        // Handle Photo Logic
        if (n.group === "Patient") {
            const photoSrc = n.img || `${DUMMY_IMAGE}?text=${n.name}`;
            animalPhoto.src = photoSrc;
            animalPhoto.classList.remove("hidden");
            proxyFallbackText.classList.add("hidden");

            animalCount.innerText = n.count;
            // Use specific info string that maps to JSON description proxy
            animalInfo.innerHTML = n.info;
        } else if (n.group === "Subcategory" || n.group === "Category") {
            // Hide image for categories/subcategories and show proxy fallback or empty
            animalPhoto.classList.add("hidden");
            proxyFallbackText.classList.remove("hidden");

            animalCount.innerText = n.totalPatients;
            animalInfo.innerHTML = n.info.replace("|", "<br>");
        }
    } else {
        infoPanel.style.opacity = "0";
        infoPanel.style.display = "none";
        if (sidebarDefault) sidebarDefault.style.display = "block";
    }
}