// Shared decorative effects; independent of page-specific scripts.
(() => {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let networkRoot = document.querySelector(".edge-network");
  if (!networkRoot) {
    networkRoot = document.createElement("div");
    networkRoot.className = "edge-network";
    networkRoot.setAttribute("aria-hidden", "true");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "edge-network-lines");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    const dots = document.createElement("div");
    dots.className = "edge-network-nodes";
    networkRoot.append(svg, dots);
    (document.querySelector(".page-shell") || document.body).prepend(networkRoot);
  }
  const networkSvg = document.querySelector(".edge-network-lines");
  const networkNodesRoot = document.querySelector(".edge-network-nodes");

  if (networkRoot && networkSvg && networkNodesRoot) {
    const isCompactViewport = window.matchMedia("(max-width: 720px)").matches;
    const pullRadius = isCompactViewport ? 170 : 250;
    const lineRadius = isCompactViewport ? 145 : 205;
    const nodeCount = isCompactViewport ? 20 : 34;
    const cursor = {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      active: false,
    };

    const nodes = Array.from({ length: nodeCount }, (_, index) => {
      const node = document.createElement("span");
      node.className = `edge-network-node${index % 6 === 0 ? " is-alert" : ""}`;
      networkNodesRoot.append(node);

      return {
        node,
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.18,
        vy: (Math.random() - 0.5) * 0.18,
        drift: 0.08 + Math.random() * 0.16,
        seed: Math.random() * Math.PI * 2,
      };
    });

    const maxLineCount = nodeCount * 3;
    const lines = Array.from({ length: maxLineCount }, (_, index) => {
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");

      if (index % 5 === 0) {
        line.classList.add("alert-line");
      }

      networkSvg.append(line);
      return line;
    });

    const resetNodePositions = () => {
      nodes.forEach((nodeData) => {
        nodeData.x = Math.random() * window.innerWidth;
        nodeData.y = Math.random() * window.innerHeight;
      });
    };

    const updateNetwork = () => {
      const time = performance.now() * 0.0012;

      nodes.forEach((nodeData, index) => {
        const driftX = Math.cos(time * nodeData.drift + nodeData.seed) * 0.016;
        const driftY = Math.sin(time * nodeData.drift + nodeData.seed * 1.2) * 0.016;

        nodeData.vx += driftX;
        nodeData.vy += driftY;

        if (cursor.active) {
          const dx = cursor.x - nodeData.x;
          const dy = cursor.y - nodeData.y;
          const distance = Math.hypot(dx, dy);

          if (distance < pullRadius) {
            const force = 1 - distance / pullRadius;
            const orbitRadius = 24 + (index % 6) * 8;
            const orbitAngle = time * (0.5 + index * 0.01) + nodeData.seed;
            const targetX = cursor.x + Math.cos(orbitAngle) * orbitRadius;
            const targetY = cursor.y + Math.sin(orbitAngle) * orbitRadius;
            const tx = targetX - nodeData.x;
            const ty = targetY - nodeData.y;

            nodeData.vx += tx * force * 0.0055;
            nodeData.vy += ty * force * 0.0055;

            if (distance < lineRadius * 0.75) {
              nodeData.vx += dx * force * 0.0009;
              nodeData.vy += dy * force * 0.0009;
            }
          }
        }

        nodeData.vx *= 0.992;
        nodeData.vy *= 0.992;
        nodeData.x += nodeData.vx;
        nodeData.y += nodeData.vy;

        if (nodeData.x < -30) {
          nodeData.x = window.innerWidth + 30;
        } else if (nodeData.x > window.innerWidth + 30) {
          nodeData.x = -30;
        }

        if (nodeData.y < -30) {
          nodeData.y = window.innerHeight + 30;
        } else if (nodeData.y > window.innerHeight + 30) {
          nodeData.y = -30;
        }

        nodeData.node.style.transform = `translate(${nodeData.x}px, ${nodeData.y}px)`;
        nodeData.node.style.opacity = `${0.42 + ((Math.sin(time + index) + 1) * 0.16)}`;
      });

      let lineIndex = 0;

      for (let index = 0; index < nodes.length; index += 1) {
        const fromNode = nodes[index];

        for (let nextIndex = index + 1; nextIndex < nodes.length; nextIndex += 1) {
          const toNode = nodes[nextIndex];
          const dx = toNode.x - fromNode.x;
          const dy = toNode.y - fromNode.y;
          const distance = Math.hypot(dx, dy);

          if (distance <= lineRadius && lineIndex < lines.length) {
            const line = lines[lineIndex];
            const opacity = 1 - distance / lineRadius;

            line.setAttribute("x1", `${(fromNode.x / window.innerWidth) * 100}`);
            line.setAttribute("y1", `${(fromNode.y / window.innerHeight) * 100}`);
            line.setAttribute("x2", `${(toNode.x / window.innerWidth) * 100}`);
            line.setAttribute("y2", `${(toNode.y / window.innerHeight) * 100}`);
            line.style.opacity = `${opacity * 0.8}`;
            lineIndex += 1;
          }
        }
      }

      while (lineIndex < lines.length) {
        lines[lineIndex].style.opacity = "0";
        lineIndex += 1;
      }

      if (!reducedMotion.matches) window.requestAnimationFrame(updateNetwork);
    };

    window.addEventListener("pointermove", (event) => {
      cursor.x = event.clientX;
      cursor.y = event.clientY;
      cursor.active = true;
    });

    window.addEventListener("pointerleave", () => {
      cursor.active = false;
    });

    window.addEventListener("resize", () => {
      resetNodePositions();
    });

    resetNodePositions();
    updateNetwork();
  }

  if (!reducedMotion.matches) {
    const crawlerCanvas = document.createElement("canvas");
    const crawlerContext = crawlerCanvas.getContext("2d");
    if (!crawlerContext) return;
    const compactCrawler = window.matchMedia("(max-width: 720px)").matches;
    const crawlerScale = compactCrawler ? 0.72 : 1;
    const clampCrawlerPoint = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

    crawlerCanvas.className = "cyber-crawler-canvas";
    crawlerCanvas.setAttribute("aria-hidden", "true");
    document.body.append(crawlerCanvas);

    let crawlerWords = [];
    let crawlerWordsUpdated = 0;
    const crawlerContacts = [];
    let crawlerScrollY = window.scrollY;

    // Ranges locate words without inserting spans into interactive or dynamic content.
    const refreshCrawlerWords = (now) => {
      if (now - crawlerWordsUpdated < 700) {
        return;
      }

      crawlerWordsUpdated = now;
      const words = [];
      document.querySelectorAll("main h1, main h2, main h3, main p, main li, main a").forEach((element) => {
        const bounds = element.getBoundingClientRect();
        if (bounds.bottom < 60 || bounds.top > window.innerHeight || !element.getClientRects().length) {
          return;
        }

        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode()) && words.length < 1200) {
          if (node.parentElement.closest("pre, code, button, textarea, [aria-hidden='true']") ||
            node.parentElement.closest("h1, h2, h3, p, li, a") !== element) {
            continue;
          }

          for (const match of node.textContent.matchAll(/\S+/g)) {
            const range = document.createRange();
            range.setStart(node, match.index);
            range.setEnd(node, match.index + match[0].length);
            const rect = range.getBoundingClientRect();
            if (rect.width > 2 && rect.height > 4 && rect.top > 55 && rect.bottom < window.innerHeight - 12 &&
              rect.left >= 0 && rect.right <= window.innerWidth) {
              words.push({ range, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
            }
          }
        }
      });
      crawlerWords = words;
    };

    const crawlerState = {
      x: Math.min(window.innerWidth - 80, Math.max(80, window.innerWidth * 0.72)),
      y: Math.min(window.innerHeight - 80, Math.max(110, window.innerHeight * 0.34)),
      targetX: 0,
      targetY: 0,
      heading: 0,
      speed: compactCrawler ? 27 : 36,
      pausedUntil: performance.now() + 650,
      lastFrame: performance.now(),
      alertedUntil: 0,
      scanPulse: 0,
      targetTimer: 0,
    };

    const crawlerLegs = [-1, 1].flatMap((side) => (
      [-18, -7, 7, 18].map((forward, index) => ({
        side,
        forward: forward * crawlerScale,
        reach: (34 + Math.abs(index - 1.5) * 4) * crawlerScale,
        footX: crawlerState.x,
        footY: crawlerState.y,
        fromX: crawlerState.x,
        fromY: crawlerState.y,
        toX: crawlerState.x,
        toY: crawlerState.y,
        stepStarted: 0,
        stepDuration: 230 + index * 18,
        stepping: false,
        gait: (index + (side > 0 ? 1 : 0)) % 2,
        word: null,
      }))
    ));

    const rotateCrawlerPoint = (forward, lateral) => ({
      x: crawlerState.x + Math.cos(crawlerState.heading) * forward - Math.sin(crawlerState.heading) * lateral,
      y: crawlerState.y + Math.sin(crawlerState.heading) * forward + Math.cos(crawlerState.heading) * lateral,
    });

    const getCrawlerTargets = () => Array.from(document.querySelectorAll(
      "main h1, main h2, main h3, main p, main li, main a, main .panel, main article, main .section-heading"
    )).filter((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 90
        && rect.height > 16
        && rect.bottom > 74
        && rect.top < window.innerHeight - 34;
    });

    const getCrawlerWaypoint = () => {
      refreshCrawlerWords(performance.now());
      if (crawlerWords.length) {
        const nearby = crawlerWords.filter((word) => {
          const distance = Math.hypot(word.x - crawlerState.x, word.y - crawlerState.y);
          return distance > 35 && distance < 240;
        });
        const options = nearby.length ? nearby : crawlerWords;
        const word = options[Math.floor(Math.random() * options.length)];
        return {
          x: clampCrawlerPoint(word.x, 58, window.innerWidth - 58),
          y: clampCrawlerPoint(word.y, 76, window.innerHeight - 58),
        };
      }
      const targets = getCrawlerTargets();

      if (!targets.length) {
        return {
          x: 65 + Math.random() * Math.max(30, window.innerWidth - 130),
          y: 90 + Math.random() * Math.max(30, window.innerHeight - 180),
        };
      }

      const rect = targets[Math.floor(Math.random() * targets.length)].getBoundingClientRect();
      const useHorizontalEdge = rect.width > 150 || Math.random() > 0.5;
      const x = useHorizontalEdge
        ? rect.left + Math.random() * rect.width
        : (Math.random() > 0.5 ? rect.left : rect.right);
      const y = useHorizontalEdge
        ? (Math.random() > 0.5 ? rect.top : rect.bottom)
        : rect.top + Math.random() * rect.height;

      return {
        x: clampCrawlerPoint(x, 58, window.innerWidth - 58),
        y: clampCrawlerPoint(y, 76, window.innerHeight - 58),
      };
    };

    const getIdealFoot = (leg, stride = 0) => rotateCrawlerPoint(
      leg.forward + stride,
      leg.side * leg.reach
    );

    const plantCrawlerLegs = () => {
      crawlerLegs.forEach((leg) => {
        const foot = getIdealFoot(leg);
        const word = crawlerWords.filter((candidate) =>
          Math.hypot(candidate.x - foot.x, candidate.y - foot.y) < 32 * crawlerScale
        ).sort((left, right) =>
          Math.hypot(left.x - foot.x, left.y - foot.y) - Math.hypot(right.x - foot.x, right.y - foot.y)
        )[0];
        leg.word = word || null;
        leg.footX = word ? word.x : foot.x;
        leg.footY = word ? word.y : foot.y;
        leg.stepping = false;
        if (word) {
          crawlerContacts.push({ range: word.range, until: performance.now() + 1400, gait: leg.gait });
        }
      });
    };

    const chooseCrawlerTarget = (now) => {
      window.clearTimeout(crawlerState.targetTimer);
      crawlerState.targetTimer = 0;
      const waypoint = getCrawlerWaypoint();
      crawlerState.targetX = waypoint.x;
      crawlerState.targetY = waypoint.y;
      crawlerState.pausedUntil = now;
    };

    const resizeCrawlerCanvas = () => {
      const density = Math.min(window.devicePixelRatio || 1, 2);
      crawlerCanvas.width = Math.round(window.innerWidth * density);
      crawlerCanvas.height = Math.round(window.innerHeight * density);
      crawlerContext.setTransform(density, 0, 0, density, 0, 0);
      crawlerState.x = clampCrawlerPoint(crawlerState.x, 58, window.innerWidth - 58);
      crawlerState.y = clampCrawlerPoint(crawlerState.y, 76, window.innerHeight - 58);
      plantCrawlerLegs();
    };

    const startCrawlerStep = (leg, now, stride) => {
      const target = getIdealFoot(leg, stride);
      const hip = rotateCrawlerPoint(leg.forward * 0.58, leg.side * 8 * crawlerScale);
      const available = crawlerWords.filter((word) =>
        Math.hypot(word.x - target.x, word.y - target.y) < 38 * crawlerScale &&
        Math.hypot(word.x - hip.x, word.y - hip.y) < 80 * crawlerScale &&
        !crawlerLegs.some((other) => other !== leg && other.word === word)
      ).sort((left, right) =>
        Math.hypot(left.x - target.x, left.y - target.y) - Math.hypot(right.x - target.x, right.y - target.y)
      );
      leg.word = available[0] || null;
      leg.fromX = leg.footX;
      leg.fromY = leg.footY;
      leg.toX = leg.word ? leg.word.x : target.x;
      leg.toY = leg.word ? leg.word.y : target.y;
      leg.stepStarted = now;
      leg.stepping = true;
    };

    const updateCrawlerLegs = (now, moving) => {
      crawlerLegs.forEach((leg) => {
        if (!leg.stepping) {
          return;
        }

        const progress = clampCrawlerPoint((now - leg.stepStarted) / leg.stepDuration, 0, 1);
        const eased = progress * progress * (3 - 2 * progress);
        const lift = Math.sin(progress * Math.PI) * 8 * crawlerScale;
        leg.footX = leg.fromX + (leg.toX - leg.fromX) * eased;
        leg.footY = leg.fromY + (leg.toY - leg.fromY) * eased - lift;

        if (progress >= 1) {
          leg.stepping = false;
          if (leg.word?.range.startContainer.isConnected) {
            crawlerContacts.push({ range: leg.word.range, until: now + 1400, gait: leg.gait });
          }
        }
      });

      if (!moving || crawlerLegs.filter((leg) => leg.stepping).length >= 2) {
        return;
      }

      const activeGaits = new Set(crawlerLegs.filter((leg) => leg.stepping).map((leg) => leg.gait));
      const candidates = crawlerLegs
        .filter((leg) => !leg.stepping && !activeGaits.has(leg.gait))
        .map((leg) => {
          const ideal = getIdealFoot(leg, 10 * crawlerScale);
          return { leg, distance: Math.hypot(ideal.x - leg.footX, ideal.y - leg.footY) };
        })
        .sort((left, right) => right.distance - left.distance);

      if (candidates[0]?.distance > 12 * crawlerScale) {
        const gait = candidates[0].leg.gait;
        candidates
          .filter((candidate) => candidate.leg.gait === gait)
          .slice(0, 2)
          .forEach((candidate) => startCrawlerStep(candidate.leg, now, 13 * crawlerScale));
      }
    };

    const drawCrawlerLine = (from, to, colour, width = 1.45) => {
      crawlerContext.beginPath();
      crawlerContext.moveTo(from.x, from.y);
      crawlerContext.lineTo(to.x, to.y);
      crawlerContext.strokeStyle = colour;
      crawlerContext.lineWidth = width * crawlerScale;
      crawlerContext.shadowColor = colour;
      crawlerContext.shadowBlur = 7 * crawlerScale;
      crawlerContext.stroke();
    };

    const drawCrawlerNode = (point, colour, radius = 2.2) => {
      crawlerContext.beginPath();
      crawlerContext.arc(point.x, point.y, radius * crawlerScale, 0, Math.PI * 2);
      crawlerContext.fillStyle = colour;
      crawlerContext.shadowColor = colour;
      crawlerContext.shadowBlur = 9 * crawlerScale;
      crawlerContext.fill();
    };

    const drawCyberCrawler = (now, moving) => {
      crawlerContext.clearRect(0, 0, window.innerWidth, window.innerHeight);
      crawlerContext.shadowBlur = 0;
      for (let index = crawlerContacts.length - 1; index >= 0; index -= 1) {
        const contact = crawlerContacts[index];
        if (contact.until <= now || !contact.range.startContainer.isConnected) {
          crawlerContacts.splice(index, 1);
          continue;
        }
        const rect = contact.range.getBoundingClientRect();
        const opacity = Math.min(1, (contact.until - now) / 600);
        crawlerContext.fillStyle = contact.gait
          ? `rgba(255, 78, 167, ${opacity * 0.28})`
          : `rgba(72, 236, 255, ${opacity * 0.3})`;
        crawlerContext.fillRect(rect.left - 2, rect.top, rect.width + 4, rect.height);
        crawlerContext.strokeStyle = contact.gait
          ? `rgba(255, 78, 167, ${opacity * 0.85})`
          : `rgba(72, 236, 255, ${opacity * 0.85})`;
        crawlerContext.lineWidth = 1;
        crawlerContext.strokeRect(rect.left - 2, rect.top, rect.width + 4, rect.height);
      }
      crawlerContext.lineCap = "round";
      crawlerContext.lineJoin = "round";

      crawlerLegs.forEach((leg, index) => {
        const hip = rotateCrawlerPoint(leg.forward * 0.58, leg.side * 8 * crawlerScale);
        const deltaX = leg.footX - hip.x;
        const deltaY = leg.footY - hip.y;
        const length = Math.max(Math.hypot(deltaX, deltaY), 1);
        const bend = leg.side * (11 + (index % 4) * 1.5) * crawlerScale;
        const knee = {
          x: hip.x + deltaX * 0.5 - (deltaY / length) * bend,
          y: hip.y + deltaY * 0.5 + (deltaX / length) * bend,
        };
        const colour = leg.gait ? "rgba(255, 78, 167, 0.9)" : "rgba(75, 235, 255, 0.92)";

        drawCrawlerLine(hip, knee, colour);
        drawCrawlerLine(knee, { x: leg.footX, y: leg.footY }, colour);
        drawCrawlerNode(knee, colour, 1.8);
        drawCrawlerNode({ x: leg.footX, y: leg.footY }, colour, leg.stepping ? 2.8 : 2.1);
      });

      const rear = rotateCrawlerPoint(-18 * crawlerScale, 0);
      const centre = rotateCrawlerPoint(0, 0);
      const crown = rotateCrawlerPoint(-4 * crawlerScale, -9 * crawlerScale);
      const keel = rotateCrawlerPoint(-4 * crawlerScale, 9 * crawlerScale);
      const head = rotateCrawlerPoint(17 * crawlerScale, 0);
      const jawTop = rotateCrawlerPoint(26 * crawlerScale, -6 * crawlerScale);
      const jawBottom = rotateCrawlerPoint(26 * crawlerScale, 6 * crawlerScale);
      const shellColour = now < crawlerState.alertedUntil ? "#ff486f" : "#48ecff";

      drawCrawlerLine(rear, crown, shellColour, 2.2);
      drawCrawlerLine(crown, head, shellColour, 2.2);
      drawCrawlerLine(head, keel, "#ff4ea7", 2.2);
      drawCrawlerLine(keel, rear, shellColour, 2.2);
      drawCrawlerLine(rear, centre, "rgba(129, 247, 255, 0.86)", 1.4);
      drawCrawlerLine(centre, head, "rgba(129, 247, 255, 0.86)", 1.4);
      drawCrawlerLine(head, jawTop, shellColour, 1.8);
      drawCrawlerLine(head, jawBottom, shellColour, 1.8);
      drawCrawlerLine(jawTop, jawBottom, "rgba(238, 250, 255, 0.9)", 1.4);
      drawCrawlerNode(rear, "#ff4ea7", 3);
      drawCrawlerNode(centre, "#091126", 4.5);
      drawCrawlerNode(crown, shellColour, 2.4);
      drawCrawlerNode(keel, shellColour, 2.4);
      drawCrawlerNode(head, "#ff3c68", 3.6);

      if (!moving) {
        crawlerState.scanPulse = (crawlerState.scanPulse + 0.022) % 1;
        crawlerContext.beginPath();
        crawlerContext.arc(
          head.x,
          head.y,
          (10 + crawlerState.scanPulse * 25) * crawlerScale,
          0,
          Math.PI * 2
        );
        crawlerContext.strokeStyle = `rgba(72, 236, 255, ${0.62 * (1 - crawlerState.scanPulse)})`;
        crawlerContext.lineWidth = 1;
        crawlerContext.shadowBlur = 0;
        crawlerContext.stroke();
      }
    };

    const animateCyberCrawler = (now) => {
      refreshCrawlerWords(now);
      const elapsed = Math.min((now - crawlerState.lastFrame) / 1000, 0.05);
      crawlerState.lastFrame = now;
      const deltaX = crawlerState.targetX - crawlerState.x;
      const deltaY = crawlerState.targetY - crawlerState.y;
      const distance = Math.hypot(deltaX, deltaY);
      const moving = now >= crawlerState.pausedUntil && distance > 3;

      if (moving) {
        const desiredHeading = Math.atan2(deltaY, deltaX);
        const headingDelta = Math.atan2(
          Math.sin(desiredHeading - crawlerState.heading),
          Math.cos(desiredHeading - crawlerState.heading)
        );
        crawlerState.heading += headingDelta * Math.min(1, elapsed * 6);
        const step = Math.min(distance, crawlerState.speed * elapsed);
        crawlerState.x += (deltaX / distance) * step;
        crawlerState.y += (deltaY / distance) * step;
      } else if (distance <= 3 && now >= crawlerState.pausedUntil) {
        crawlerState.pausedUntil = now + 700 + Math.random() * 1100;
        crawlerState.targetTimer = window.setTimeout(
          () => chooseCrawlerTarget(performance.now()),
          crawlerState.pausedUntil - now
        );
      }

      updateCrawlerLegs(now, moving);
      drawCyberCrawler(now, moving);
      window.requestAnimationFrame(animateCyberCrawler);
    };

    window.addEventListener("pointermove", (event) => {
      const deltaX = crawlerState.x - event.clientX;
      const deltaY = crawlerState.y - event.clientY;
      const distance = Math.hypot(deltaX, deltaY);

      if (distance < 120) {
        window.clearTimeout(crawlerState.targetTimer);
        crawlerState.targetTimer = 0;
        const safeDistance = Math.max(distance, 1);
        crawlerState.targetX = clampCrawlerPoint(
          crawlerState.x + (deltaX / safeDistance) * 165,
          58,
          window.innerWidth - 58
        );
        crawlerState.targetY = clampCrawlerPoint(
          crawlerState.y + (deltaY / safeDistance) * 130,
          76,
          window.innerHeight - 58
        );
        crawlerState.pausedUntil = 0;
        crawlerState.alertedUntil = performance.now() + 900;
      }
    }, { passive: true });

    window.addEventListener("resize", resizeCrawlerCanvas);
    window.addEventListener("scroll", () => {
      const shift = window.scrollY - crawlerScrollY;
      crawlerScrollY = window.scrollY;
      crawlerWordsUpdated = 0;
      crawlerLegs.forEach((leg) => {
        leg.footY -= shift;
        leg.fromY -= shift;
        leg.toY -= shift;
      });
      if (Math.abs(shift) > 80) {
        plantCrawlerLegs();
      }
      chooseCrawlerTarget(performance.now());
    }, { passive: true });
    refreshCrawlerWords(performance.now() + 700);
    if (crawlerWords.length) {
      const entryWord = crawlerWords.slice().sort((left, right) =>
        Math.hypot(left.x - window.innerWidth * 0.4, left.y - window.innerHeight * 0.7) -
        Math.hypot(right.x - window.innerWidth * 0.4, right.y - window.innerHeight * 0.7)
      )[0];
      crawlerState.x = clampCrawlerPoint(entryWord.x, 58, window.innerWidth - 58);
      crawlerState.y = clampCrawlerPoint(entryWord.y, 76, window.innerHeight - 58);
    }
    resizeCrawlerCanvas();
    chooseCrawlerTarget(performance.now());
    window.requestAnimationFrame(animateCyberCrawler);
  }
})();
