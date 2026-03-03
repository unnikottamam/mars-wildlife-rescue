require('../css/style.css');

// Fetch relative to the compiled index.html location
fetch('data.json')
    .then(res => res.json())
    .then(data => { initGraph(data); initDashboard(data); })
    .catch(err => {
        console.error("Error loading data:", err);
        const div = document.createElement('div');
        Object.assign(div.style, { position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', background: '#ffcccc', padding: '20px', color: '#900' });
        div.innerText = "Error loading 'data.json'. Please use a local server.";
        document.body.appendChild(div);
    });

function initGraph(data) {
    const nodes = [], links = [];

    // Add central invisible root to pull categories together
    const rootId = 'Root';
    nodes.push({ id: rootId, name: '', group: 'Root', color: 'rgba(0,0,0,0)', val: 0.1, info: '', count: 0, isHub: true });

    data.forEach(g => {
        const total = g.patients.reduce((s, p) => s + p.count, 0);
        const catId = `Category-${g.category}`;
        nodes.push({ id: catId, name: g.category, group: "Category", color: g.color, val: 12, info: `Species: ${g.patients.length} | Total Patients: ${total}`, count: g.patients.length, totalPatients: total, isHub: true });

        // Link root to category
        links.push({ source: rootId, target: catId, color: 'rgba(255,255,255,0.1)' });

        // Group patients into subcategories logically based on their name
        const subcategories = {};

        g.patients.forEach(p => {
            let subcat = "Other";
            const name = p.name.toLowerCase();

            if (g.category === "Birds") {
                if (name.includes("owl")) subcat = "Owls";
                else if (name.includes("eagle") || name.includes("hawk") || name.includes("falcon") || name.includes("kestrel") || name.includes("merlin")) subcat = "Birds of Prey";
                else if (name.includes("gull") || name.includes("heron") || name.includes("sandpiper") || name.includes("killdeer") || name.includes("snipe")) subcat = "Shorebirds & Gulls";
                else if (name.includes("duck") || name.includes("goose") || name.includes("swan") || name.includes("merganser") || name.includes("teal") || name.includes("scoter") || name.includes("loon") || name.includes("grebe")) subcat = "Waterfowl";
                else if (name.includes("woodpecker") || name.includes("flicker") || name.includes("sapsucker")) subcat = "Woodpeckers";
                else if (name.includes("hummingbird")) subcat = "Hummingbirds";
                else subcat = "Songbirds & Passerines";
            } else if (g.category === "Mammals") {
                if (name.includes("bat") || name.includes("myotis")) subcat = "Bats";
                else if (name.includes("squirrel") || name.includes("mouse") || name.includes("vole") || name.includes("beaver")) subcat = "Rodents";
                else if (name.includes("deer")) subcat = "Ungulates";
                else if (name.includes("raccoon") || name.includes("otter") || name.includes("mink")) subcat = "Carnivores";
                else if (name.includes("seal")) subcat = "Marine Mammals";
                else subcat = "Other Mammals";
            } else if (g.category === "Reptiles") {
                if (name.includes("snake")) subcat = "Snakes";
                else if (name.includes("lizard")) subcat = "Lizards";
                else if (name.includes("turtle")) subcat = "Turtles";
            } else if (g.category === "Amphibians") {
                if (name.includes("frog") || name.includes("toad")) subcat = "Frogs & Toads";
                else if (name.includes("salamander") || name.includes("newt")) subcat = "Salamanders & Newts";
            }

            if (!subcategories[subcat]) {
                subcategories[subcat] = { patients: [], count: 0 };
            }
            subcategories[subcat].patients.push(p);
            subcategories[subcat].count += p.count;
        });

        Object.keys(subcategories).forEach(subcatName => {
            const subcatId = `Subcat-${g.category}-${subcatName}`;
            const subcatData = subcategories[subcatName];

            // Subcategory Node (slightly smaller than Category but bigger than indiv patients)
            nodes.push({ id: subcatId, name: subcatName, group: "Subcategory", color: d3.color(g.color).brighter(0.5).formatHex(), val: 6, info: `Subcategory: ${subcatName} | Total: ${subcatData.count}`, count: subcatData.count, totalPatients: subcatData.count, isHub: true });

            // Link Category to Subcategory
            links.push({ source: catId, target: subcatId, color: g.color });

            // Link Subcategory to Individual Patients
            subcatData.patients.forEach(p => {
                // To make the difference obvious: small counts (1) are tiny, large counts scale up slightly
                const nodeSize = p.count === 1 ? 0.3 : (Math.log1p(p.count) * 2.5);
                nodes.push({ id: p.name, name: p.name, group: "Patient", color: g.color, val: nodeSize, info: `Count: ${p.count}`, count: p.count });
                links.push({ source: subcatId, target: p.name, color: g.color });
            });
        });
    });

    const c = document.getElementById('graph-container');
    const Graph = ForceGraph3D()(c)
        .width(c.clientWidth)
        .height(c.clientHeight)
        .graphData({ nodes, links })
        .nodeLabel(n => `<div style="background:rgba(255,255,255,0.95);color:#333;padding:8px 12px;border:1px solid #ccc;font-family:sans-serif;box-shadow:0 4px 6px rgba(0,0,0,0.1);text-align:center;border-left:5px solid ${n.color}"><div style="font-weight:bold;font-size:14px">${n.name}</div><div style="font-size:12px;color:#666;margin-top:2px">${n.isHub ? (n.group === "Category" ? `Species: ${n.count} <br> Total Patients: ${n.totalPatients}` : `Subcategory: ${n.name} <br> Total Patients: ${n.totalPatients}`) : `Count: ${n.count}`}</div></div>`)
        .nodeColor('color')
        .nodeVal('val')
        .nodeResolution(16)
        .nodeOpacity(0.9)
        .linkOpacity(0.4)
        .linkColor(l => l.source.color || '#fff')
        .linkWidth(0.5)
        .backgroundColor('#101010ff')
        // Removing linkDirectionalParticles for pulse effect
        // Using built-in natural forces to get network-like overlap:
        .d3Force('link', d3.forceLink().distance(d => {
            if (d.source.id === 'Root') return 10;
            if (d.source.group === "Category") return 15; // Distance to subcategory
            if (d.source.group === "Subcategory") return 8; // Distance from subcategory to patient
            return 5;
        }))
        .d3Force('charge', d3.forceManyBody().strength(-8)) // Heavily reduced charge so they cluster tighter and overlap like a network
        .d3Force('center', d3.forceCenter(0, 0, 0))
        .onNodeHover(n => { c.style.cursor = n ? 'pointer' : null; updateInfoPanel(n); })
        .onNodeClick(n => {
            if (n.group === 'Root') return;
            const dist = 100, ratio = 1 + dist / Math.hypot(n.x, n.y, n.z);
            Graph.cameraPosition({ x: n.x * ratio, y: n.y * ratio, z: n.z * ratio }, n, 2000);
        })
        .showNavInfo(true);

    // Initial positioning and max zoom restrictions
    setTimeout(() => {
        Graph.cameraPosition({ x: 0, y: 0, z: 250 });
        Graph.zoomToFit(800, 20);

        const controls = Graph.controls();
        // Allow minimal or no zoom (keep it restricted so it stays within container)
        controls.minDistance = 50;
        controls.maxDistance = 400; // Cannot zoom out excessively
    }, 1000);

    window.addEventListener('resize', () => { Graph.width(c.clientWidth); Graph.height(c.clientHeight); });
}

function initDashboard(data) { drawPieChart(data); drawTable(data); }

function drawPieChart(data) {
    const cats = data.map(d => ({ label: d.category, value: d.patients.reduce((a, p) => a + p.count, 0), color: d.color }));
    const w = 300, h = 300, r = Math.min(w, h) / 2;
    const svg = d3.select("#pie-chart").append("svg").attr("width", w).attr("height", h).append("g").attr("transform", `translate(${w / 2},${h / 2})`);
    const pie = d3.pie().value(d => d.value);
    const arc = d3.arc().innerRadius(60).outerRadius(r);
    const labelArc = d3.arc().innerRadius(r - 40).outerRadius(r - 40);
    const arcs = svg.selectAll("arc").data(pie(cats)).enter().append("g").attr("class", "arc");
    arcs.append("path").attr("d", arc).attr("fill", d => d.data.color).attr("stroke", "white").style("stroke-width", "2px");
    arcs.append("text").attr("transform", d => `translate(${labelArc.centroid(d)})`).attr("text-anchor", "middle").text(d => d.data.value).style("fill", "#fff").style("font-size", "12px").style("font-weight", "bold");
}

function drawTable(data) {
    const div = document.getElementById('species-table');
    let all = [];
    data.forEach(g => g.patients.forEach(p => all.push({ ...p, category: g.category, catColor: g.color })));
    all.sort((a, b) => b.count - a.count);
    div.innerHTML = `<table><thead><tr><th>Species</th><th>Category</th><th>Count</th></tr></thead><tbody>${all.map(p => `<tr><td style="font-weight:500">${p.name}</td><td><span style="color:${p.catColor};font-weight:bold">${p.category}</span></td><td>${p.count}</td></tr>`).join('')}</tbody></table>`;
}

const infoPanel = document.getElementById("info-panel");
const sidebarDefault = document.getElementById("sidebar-default");
const speciesName = document.getElementById("species-name");
const catName = document.getElementById("cat-name");
const animalInfo = document.getElementById("animal-info");

function updateInfoPanel(n) {
    if (n && n.group !== 'Root') {
        if (sidebarDefault) sidebarDefault.style.display = "none";
        infoPanel.style.display = "block";
        infoPanel.style.opacity = "1";
        speciesName.innerText = n.name;
        catName.innerText = n.group === "Category" ? "Category Hub" : (n.group === "Subcategory" ? "Animal Group" : n.group);
        animalInfo.innerHTML = n.info.replace("|", "<br>");
    } else {
        infoPanel.style.opacity = "0";
        infoPanel.style.display = "none";
        if (sidebarDefault) sidebarDefault.style.display = "block";
    }
}