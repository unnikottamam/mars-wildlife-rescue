fetch('js/data.json')
    .then(res => res.json())
    .then(data => { initGraph(data); initDashboard(data); })
    .catch(err => {
        console.error("Error loading data:", err);
        const div = document.createElement('div');
        Object.assign(div.style, { position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', background: '#ffcccc', padding: '20px', color: '#900' });
        div.innerText = "Error loading 'js/data.json'. Please use a local server.";
        document.body.appendChild(div);
    });

function initGraph(data) {
    const nodes = [], links = [];
    data.forEach(g => {
        const total = g.patients.reduce((s, p) => s + p.count, 0);
        const catId = `Category-${g.category}`;
        nodes.push({ id: catId, name: g.category, group: "Category", color: g.color, val: 80, info: `Species: ${g.patients.length} | Total Patients: ${total}`, count: g.patients.length, totalPatients: total, isHub: true });
        g.patients.forEach(p => {
            nodes.push({ id: p.name, name: p.name, group: "Patient", color: g.color, val: 3 + Math.sqrt(p.count) * 2, info: `Count: ${p.count}`, count: p.count });
            links.push({ source: catId, target: p.name, color: g.color });
        });
    });

    const c = document.getElementById('graph-container');
    const Graph = ForceGraph3D()(c)
        .width(c.clientWidth)
        .height(c.clientHeight)
        .graphData({ nodes, links })
        .nodeLabel(n => `<div style="background:rgba(255,255,255,0.95);color:#333;padding:8px 12px;border:1px solid #ccc;font-family:sans-serif;box-shadow:0 4px 6px rgba(0,0,0,0.1);text-align:center;border-left:5px solid ${n.color}"><div style="font-weight:bold;font-size:14px">${n.name}</div><div style="font-size:12px;color:#666;margin-top:2px">${n.group === "Category" ? `Species: ${n.count} <br> Total Patients: ${n.totalPatients}` : `Count: ${n.count}`}</div></div>`)
        .nodeColor('color')
        .nodeVal('val')
        .nodeResolution(16)
        .nodeOpacity(1)
        .linkColor(l => l.source.color)
        .linkWidth(0.5)
        .linkDirectionalParticles(2)
        .linkDirectionalParticleWidth(2)
        .backgroundColor('#101010ff')
        .d3Force('link', d3.forceLink().distance(d => d.source.group === "Category" ? 50 : 25))
        .d3Force('charge', d3.forceManyBody().strength(-100))
        .d3Force('center', d3.forceCenter(0, 0, 0))
        .onNodeHover(n => { c.style.cursor = n ? 'pointer' : null; updateInfoPanel(n); })
        .onNodeClick(n => {
            const dist = 100, ratio = 1 + dist / Math.hypot(n.x, n.y, n.z);
            Graph.cameraPosition({ x: n.x * ratio, y: n.y * ratio, z: n.z * ratio }, n, 2000);
        })
        .showNavInfo(true);

    setTimeout(() => { Graph.cameraPosition({ x: 0, y: 0, z: 500 }); Graph.zoomToFit(400, 100); }, 1000);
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
const speciesName = document.getElementById("species-name");
const catName = document.getElementById("cat-name");
const animalInfo = document.getElementById("animal-info");

function updateInfoPanel(n) {
    if (n) {
        infoPanel.style.display = "block";
        infoPanel.style.opacity = "1";
        speciesName.innerText = n.name;
        catName.innerText = n.group === "Category" ? "Category Hub" : n.group;
        animalInfo.innerHTML = n.info.replace("|", "<br>");
    } else {
        infoPanel.style.opacity = "0";
        setTimeout(() => { if (infoPanel.style.opacity === "0") infoPanel.style.display = "none"; }, 200);
    }
}