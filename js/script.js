fetch('js/data.json')
    .then(res => res.json())
    .then(wildlifeData => {
        initGraph(wildlifeData);
        initDashboard(wildlifeData);
    })
    .catch(err => {
        console.error("Error loading data:", err);
        const errorDiv = document.createElement('div');
        errorDiv.style.position = 'absolute';
        errorDiv.style.top = '50%';
        errorDiv.style.left = '50%';
        errorDiv.style.transform = 'translate(-50%, -50%)';
        errorDiv.style.background = '#ffcccc';
        errorDiv.style.padding = '20px';
        errorDiv.style.color = '#900';
        errorDiv.innerText = "Error loading 'js/data.json'. Please use a local server.";
        document.body.appendChild(errorDiv);
    });

function initGraph(wildlifeData) {
    const nodes = [];
    const links = [];

    wildlifeData.forEach(group => {
        const totalPatients = group.patients.reduce((sum, p) => sum + p.count, 0);

        const categoryId = `Category-${group.category}`;
        nodes.push({
            id: categoryId,
            name: group.category,
            group: "Category",
            color: group.color,
            val: 80,
            info: `Species: ${group.patients.length} | Total Patients: ${totalPatients}`,
            count: group.patients.length,
            totalPatients: totalPatients,
            isHub: true
        });

        group.patients.forEach(patient => {
            const size = 3 + Math.sqrt(patient.count) * 2;

            nodes.push({
                id: patient.name,
                name: patient.name,
                group: "Patient",
                color: group.color,
                val: size,
                info: `Count: ${patient.count}`,
                count: patient.count
            });

            links.push({
                source: categoryId,
                target: patient.name,
                color: group.color
            });
        });
    });

    const graphData = { nodes, links };
    const container = document.getElementById('graph-container');

    const Graph = ForceGraph3D()
        (container)
        .width(container.clientWidth)
        .height(container.clientHeight)
        .graphData(graphData)
        .nodeLabel(node => {
            let labelText = "";
            if (node.group === "Category") {
                labelText = `Species: ${node.count} <br> Total Patients: ${node.totalPatients}`;
            } else {
                labelText = `Count: ${node.count}`;
            }

            return `<div style="
                background: rgba(255, 255, 255, 0.95);
                color: #333;
                padding: 8px 12px;
                border: 1px solid #ccc;
                font-family: sans-serif;
                box-shadow: 0 4px 6px rgba(0,0,0,0.1);
                text-align: center;
                border-left: 5px solid ${node.color};
            ">
                <div style="font-weight: bold; font-size: 14px;">${node.name}</div>
                <div style="font-size: 12px; color: #666; margin-top:2px;">${labelText}</div>
            </div>`;
        })
        .nodeColor('color')
        .nodeVal('val')
        .nodeResolution(16)
        .nodeOpacity(1)
        .linkColor(link => link.source.color)
        .linkWidth(0.5)
        .linkDirectionalParticles(2)
        .linkDirectionalParticleWidth(2)
        .backgroundColor('#101010ff')

        .d3Force('link', d3.forceLink().distance(d => d.source.group === "Category" ? 50 : 25))
        .d3Force('charge', d3.forceManyBody().strength(-100))
        .d3Force('center', d3.forceCenter(0, 0, 0))

        .onNodeHover(node => {
            container.style.cursor = node ? 'pointer' : null;
            updateInfoPanel(node);
        })
        .onNodeClick(node => {
            const distance = 100;
            const distRatio = 1 + distance / Math.hypot(node.x, node.y, node.z);
            Graph.cameraPosition(
                { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio },
                node,
                2000
            );
        })
        .showNavInfo(true);

    setTimeout(() => {
        Graph.cameraPosition({ x: 0, y: 0, z: 500 });
        Graph.zoomToFit(400, 100);
    }, 1000);

    window.addEventListener('resize', () => {
        Graph.width(container.clientWidth);
        Graph.height(container.clientHeight);
    });
}

function initDashboard(data) {
    drawPieChart(data);
    drawTable(data);
}

function drawPieChart(data) {
    const categories = data.map(d => ({
        label: d.category,
        value: d.patients.reduce((acc, p) => acc + p.count, 0),
        color: d.color
    }));

    const width = 300, height = 300, radius = Math.min(width, height) / 2;
    const svg = d3.select("#pie-chart")
        .append("svg")
        .attr("width", width)
        .attr("height", height)
        .append("g")
        .attr("transform", `translate(${width / 2},${height / 2})`);

    const pie = d3.pie().value(d => d.value);
    const arc = d3.arc().innerRadius(60).outerRadius(radius);
    const labelArc = d3.arc().innerRadius(radius - 40).outerRadius(radius - 40);

    const arcs = svg.selectAll("arc")
        .data(pie(categories))
        .enter()
        .append("g")
        .attr("class", "arc");

    arcs.append("path")
        .attr("d", arc)
        .attr("fill", d => d.data.color)
        .attr("stroke", "white")
        .style("stroke-width", "2px");

    arcs.append("text")
        .attr("transform", d => `translate(${labelArc.centroid(d)})`)
        .attr("text-anchor", "middle")
        .text(d => d.data.value)
        .style("fill", "#fff")
        .style("font-size", "12px")
        .style("font-weight", "bold");
}

function drawTable(data) {
    const tableDiv = document.getElementById('species-table');
    let html = `<table><thead><tr><th>Species</th><th>Category</th><th>Count</th></tr></thead><tbody>`;

    let allPatients = [];
    data.forEach(group => {
        group.patients.forEach(p => {
            allPatients.push({ ...p, category: group.category, catColor: group.color });
        });
    });

    allPatients.sort((a, b) => b.count - a.count);

    allPatients.forEach(p => {
        html += `<tr>
            <td style="font-weight:500;">${p.name}</td>
            <td><span style="color:${p.catColor}; font-weight:bold;">${p.category}</span></td>
            <td>${p.count}</td>
        </tr>`;
    });

    html += `</tbody></table>`;
    tableDiv.innerHTML = html;
}

const infoPanel = document.getElementById("info-panel");
const speciesName = document.getElementById("species-name");
const catName = document.getElementById("cat-name");
const animalInfo = document.getElementById("animal-info");

function updateInfoPanel(node) {
    if (node) {
        infoPanel.style.display = "block";
        infoPanel.style.opacity = "1";
        speciesName.innerText = node.name;
        catName.innerText = node.group === "Category" ? "Category Hub" : node.group;
        animalInfo.innerHTML = node.info.replace("|", "<br>");
    } else {
        infoPanel.style.opacity = "0";
        setTimeout(() => { if (infoPanel.style.opacity === "0") infoPanel.style.display = "none"; }, 200);
    }
}
