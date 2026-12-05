window.addEventListener('DOMContentLoaded', () => {

    if (typeof THREE === 'undefined') {
        console.error('Three.js library is missing!');
        return;
    }

    // ==========================================
    // 1. הגדרת סצנה וגרפיקה נקייה
    // ==========================================
    const scene = new THREE.Scene();
    
    // סביבה צבעונית רכה ושקיעה פסטלית
    scene.background = new THREE.Color(0x5a4a50);
    scene.fog = new THREE.Fog(0xd09a6d, 25, 92);


    // איכות מלאה בכל המכשירים (כמו במשחק המקורי): רזולוציה עד 1.5, החלקת קצוות וצללים רכים. בלי הורדת איכות לפי מכשיר.
    // מסכי המתנה (תפריט / לפני לחיצה / השהיה / סיום) מציירים רק כשמשהו משתנה: ציור חוזר של אותה תמונה
    // שוב ושוב גרם להבהוב בחלק מהטלפונים (נבדק על Redmi Note 14 Pro). כל שינוי קורא ל-idleRedraw().
    let idleRedrawLeft = 30;
    function idleRedraw(n) { idleRedrawLeft = Math.max(idleRedrawLeft, n || 12); }
    THREE.DefaultLoadingManager.onLoad = () => idleRedraw(6);        // תמונה / מודל שסיים להיטען
    window.addEventListener('resize', () => idleRedraw(20));
    document.addEventListener('visibilitychange', () => idleRedraw(20));
    const QUALITY = {
        // רזולוציה עד 2 (חדות). אם המכשיר לא עומד בזה (בדיקה אוטומטית בתחילת המשחק), יורדים ל-1.5 ושומרים.
        pixelRatio: Math.min(window.devicePixelRatio || 1, (() => { try { return localStorage.getItem('bb3d_low_res') === '1'; } catch (e) { return false; } })() ? 1.5 : 2),
        antialias: !/[?&]aa=0/.test(location.search),   // aa=0 בכתובת = בלי החלקת קצוות (לבדיקת ההבהוב)
        softShadows: true
    };

    // near=1.0 (במקום 0.1): אין שום דבר במרחק פחות מיחידה מהמצלמה, ודיוק העומק משתפר פי 10 (בלי הבהובי z-fighting).
    const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 1.0, 1000);
    
    let screenLimitX = 4.8;

    // מרחק המצלמה מהתותח — להגדלת "המקום" במסך: הגדל את שני הערכים (אחורה וגם למעלה קצת).
    // לקרב את המצלמה: להקטין. (ערכים קודמים: Y=8.4–8.6, Z=18.0–18.2)
    const CAM_BASE_Y = 10.0;
    const CAM_BASE_Z = 23.0;
    // הורדת התותח במסך: 0 = כמו קודם, 0.17 = התותח יורד בערך 17% מגובה המסך.
    // זו הזזה ויזואלית בלבד של התמונה — לא משנה מיקומים, התנגשויות או ירי.
    const CAM_SHIFT_DOWN = 0.17;

    // ==========================================
    // MOBILE ONLY
    // ==========================================
    // המשחק משתמש בקומפוזיציה אנכית אחת בלבד.
    function updateCameraForDevice() {
        idleRedraw(20);
        const width = window.innerWidth;
        const height = Math.max(window.innerHeight, 1);

        camera.aspect = width / height;
        camera.position.set(0, CAM_BASE_Y, CAM_BASE_Z);
        camera.lookAt(0, 2.50, -8.8);

        // שומרים על טווח תנועה מתאים למסך טלפון.
        screenLimitX = Math.max(4.25, Math.min(4.9, width / 78));

        camera.setViewOffset(width, height, 0, -height * CAM_SHIFT_DOWN, width, height);
        camera.updateProjectionMatrix();

        renderer.setSize(
            width,
            height,
            false
        );

        renderer.setPixelRatio(QUALITY.pixelRatio);
    }

    const CLASSIC_TOON_ON = true;   // תותח בסגנון קרטון (מתאים למפות המצוירות)
    const renderer = new THREE.WebGLRenderer({ antialias: QUALITY.antialias, powerPreference: "high-performance" });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(QUALITY.pixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = QUALITY.softShadows ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    document.body.appendChild(renderer.domElement);
    // שכבת 'צבע' אחידה מעל כל התמונה (תותח + רקע): אור חם שזולג מכיוון השמש של הטפט ווינייטה עדינה בקצוות.
    // זה div עם מעברי צבע של CSS - הדפדפן מצייר אותו פעם אחת, בלי עלות בכל פריים.
    const sceneGrade = document.createElement('div');
    sceneGrade.id = 'scene-grade';
    sceneGrade.style.cssText = 'position:fixed;inset:0;pointer-events:none;';
    renderer.domElement.after(sceneGrade);
    function setGradeFromImage(img) {
        try {
            const W = 12, H = 24, c = document.createElement('canvas'); c.width = W; c.height = H;
            const g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H);
            const d = g.getImageData(0, 0, W, H).data; let best = -1, bx = 0.2, by = 0.1, col = [255, 200, 130];
            for (let y = 0; y < H * 0.45; y++) for (let x = 0; x < W; x++) {   // השמש = הנקודה הכי בהירה בחלק העליון
                const i = (y * W + x) * 4, l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
                if (l > best) { best = l; bx = (x + 0.5) / W; by = (y + 0.5) / H; col = [d[i], d[i + 1], d[i + 2]]; }
            }
            const m = Math.max(col[0], col[1], col[2], 1), w = col.map(v => Math.round(v / m * 255));
            const rgb = w.join(',');
            sceneGrade.style.background =
                `radial-gradient(ellipse 95% 60% at ${(bx * 100).toFixed(0)}% ${(by * 100).toFixed(0)}%, rgba(${rgb},0.22), rgba(${rgb},0) 72%),` +
                `linear-gradient(${bx < 0.5 ? 160 : 200}deg, rgba(${rgb},0.10), rgba(${rgb},0.03) 55%, rgba(${rgb},0.07)),` +
                `radial-gradient(ellipse 125% 95% at 50% 46%, rgba(0,0,0,0) 60%, rgba(18,9,2,0.36) 100%)`;
        } catch (e) { }
    }

    // ==========================================
    // 1B. שכבת Color Grade קולנועית — ויזואלית בלבד
    // ==========================================
    const cinematicGrade = document.createElement('div');
    cinematicGrade.setAttribute('aria-hidden', 'true');
    Object.assign(cinematicGrade.style, {
        position: 'fixed',
        inset: '0',
        pointerEvents: 'none',
        zIndex: '5',
        background: 'radial-gradient(ellipse at 50% 42%, rgba(255,196,112,0.02) 0%, rgba(112,54,37,0.06) 58%, rgba(18,15,24,0.30) 100%), linear-gradient(to bottom, rgba(40,34,55,0.08), rgba(255,168,88,0.03) 58%, rgba(35,24,16,0.10))',
        mixBlendMode: 'multiply'
    });
    document.body.appendChild(cinematicGrade);

    function updateMobileViewportState() {
        const desktopBlocker = document.getElementById('desktop-blocker');
        const landscapeBlocker = document.getElementById('landscape-blocker');

        const isDesktopViewport =
            window.innerWidth > 768;

        const isLandscapePhone =
            window.innerWidth <= 768 &&
            window.innerWidth > window.innerHeight;

        if (desktopBlocker) {
            desktopBlocker.style.display =
                isDesktopViewport ? 'flex' : 'none';
        }

        if (landscapeBlocker) {
            landscapeBlocker.style.display =
                isLandscapePhone ? 'flex' : 'none';
        }
    }

    updateCameraForDevice();
    updateMobileViewportState();

    // ==========================================
    // 2. תאורה מתקדמת ל-Low Poly
    // ==========================================
    const hemiLight = new THREE.HemisphereLight(0xffd9a0, 0x172612, 0.30);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffbd78, 1.75);
    sunLight.position.set(-10, 20, 14);
    sunLight.castShadow = true;
    // טלפונים חזקים מקבלים מפת צללים חדה פי 2 (2048), שאר הטלפונים נשארים על 1024.
    const isStrongPhone = (navigator.hardwareConcurrency || 4) >= 6 && (navigator.deviceMemory || 4) >= 4;
    const SHADOW_MAP_SIZE = isStrongPhone ? 2048 : 1024;
    sunLight.shadow.mapSize.width = SHADOW_MAP_SIZE;
    sunLight.shadow.mapSize.height = SHADOW_MAP_SIZE;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 60;
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 22;
    sunLight.shadow.camera.top = 26;
    sunLight.shadow.camera.bottom = -12;
    sunLight.shadow.bias = -0.00035;
    sunLight.shadow.normalBias = 0.018;
    sunLight.shadow.radius = 1.6;
    scene.add(sunLight);

    // אור משלים קריר־סגלגל מימין: הצד המוצל נהיה קריר והמואר חם — ניגוד צבע של שקיעה.
    const fillLight = new THREE.DirectionalLight(0x7f8fd0, 0.22);
    fillLight.position.set(12, 8, 16);
    scene.add(fillLight);

    // אור קדמי עדין שמחזיר פרטים מהאזורים הכהים.
    const frontLight = new THREE.DirectionalLight(0xffd19a, 0.10);
    frontLight.position.set(0, 8, 20);
    scene.add(frontLight);

    // אור קצה זהוב מאחור-שמאל: מדגיש את קצוות הפירמידות כמו בתמונת היעד.
    const rimLight = new THREE.DirectionalLight(0xffb04a, 1.15);
    rimLight.position.set(-16, 7, -34);
    scene.add(rimLight);

    // ==========================================
    // 3. מערכת מפות
    // ==========================================
    const mapGroup = new THREE.Group();
    scene.add(mapGroup);


    // מפה אחת בלבד: המדבר (תמונת רקע + צללים על החול).
    const MAPS = {
        sand: { name: 'VOLCANO', label: 'Fire mountain', price: 0 },   // (המזהה נשאר 'sand' כדי שהשמירות של השחקנים לא יישברו)   // לשנות price כדי להפוך את המפה לנעולה/בתשלום
        jungle: { name: 'JUNGLE', label: 'Lost temple', price: 300 }
    };

    let selectedMap = localStorage.getItem('bb3d_map');
    let purchasedMaps = [];
    try { purchasedMaps = JSON.parse(localStorage.getItem('bb3d_purchased_maps') || '[]'); } catch (e) { purchasedMaps = []; }
    purchasedMaps = purchasedMaps.filter(id => MAPS[id]);
    Object.keys(MAPS).forEach(id => { if (MAPS[id].price === 0 && !purchasedMaps.includes(id)) purchasedMaps.push(id); });
    if (!MAPS[selectedMap] || !purchasedMaps.includes(selectedMap)) selectedMap = 'sand';
    localStorage.setItem('bb3d_map', selectedMap);
    localStorage.setItem('bb3d_purchased_maps', JSON.stringify(purchasedMaps));

    function clearMapGroup() {
        while (mapGroup.children.length) {
            const obj = mapGroup.children.pop();
            obj.traverse(child => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) {
                    const disposeMaterial = material => {
                        ['map', 'bumpMap', 'normalMap', 'emissiveMap', 'alphaMap', 'roughnessMap', 'metalnessMap'].forEach(k => {
                            if (material[k]) material[k].dispose();
                        });
                        material.dispose();
                    };
                    if (Array.isArray(child.material)) child.material.forEach(disposeMaterial);
                    else disposeMaterial(child.material);
                }
            });
        }
    }


    let cannonLightRefs = null;
    function addCannonLighting(mapId) {
        if (cannonLightRefs) { cannonLightRefs.forEach(l => { if (l.parent) l.parent.remove(l); }); cannonLightRefs = null; }
        let keyColor = 0x5dd7ff;
        let rimColor = 0xc6edff;

        if (mapId === 'desert') {
            keyColor = 0xffc77a;
            rimColor = 0xb8d6ff;
        } else if (mapId === 'ice') {
            keyColor = 0xbcefff;
            rimColor = 0xe7fbff;
        } else if (mapId === 'volcano') {
            keyColor = 0x6fa8ff;
            rimColor = 0xb8d4ff;
        }

        const key = new THREE.PointLight(keyColor, mapId === 'volcano' ? 0.45 : 0.22, 6.5, 2);
        key.position.set(0, 2.7, 2.2);
        cannonGroup.add(key);

        const rim = new THREE.PointLight(rimColor, 0.34, 7, 2);
        rim.position.set(0, 2.0, -2.4);
        cannonGroup.add(rim);

        // תאורת צד חלשה שמדגישה את הקימורים בזמן תנועה.
        const side = new THREE.PointLight(0xffffff, 0.12, 5, 2);
        side.position.set(3.2, 1.15, 0.4);
        cannonGroup.add(side);
        cannonLightRefs = [key, rim, side];
        if (MAP_WALLPAPERS[selectedMap]) {   // שקיעה: אור קדמי חם, אור אחורי כתום כמו השמש שמאחורי הפירמידות
            const L = WALLPAPER_LIGHTS[selectedMap] || WALLPAPER_LIGHTS.sand;
            key.color.set(L.key[0]); key.intensity = L.key[1];
            rim.color.set(L.krim[0]); rim.intensity = L.krim[1];
        }
    }


    // ==========================================
    // רקע טפט: מפה שהיא תמונה אחת במקום עולם תלת-ממדי (הרבה יותר קל לטלפונים חלשים).
    // להוסיף טפט למפה: לשים את התמונה בתיקיית המשחק ולרשום את שמה כאן.
    // ==========================================
    const MAP_WALLPAPERS = { sand: 'bg_volcano.jpg?v=1', jungle: 'bg_jungle.jpg?v=2' };
    // תאורה לכל מפת טפט, כדי שהתותח ייראה שייך לתמונה
    const WALLPAPER_LIGHTS = {
        // הר געש: האור מגיע מהלוע הזוהר מאחור (במרכז), אור קצה כתום חזק, צללים סגולים קרירים
        sand:   { bg: 0x3a2436, tint: [0x8a6aa8, 0x4a3442, 0xff7a30], sun: [0xff9a50, 1.05], hemi: [0xb48aa8, 0x3c2c3a, 0.5],
                  rim: [0xff7a30, 1.6], fill: [0x8a74c8, 0.32], key: [0xffb27a, 0.24], krim: [0xff8a40, 0.75],
                  sunPos: [0, 24, -26], shadow: 0.5 },
        // ג'ונגל: שמש זהובה משמאל למעלה, החזר אור ירקרק-חום מהאדמה והעלים, אור אחורי זהוב רך
        // השמש שבתמונה נמצאת מאחור (מעל המקדש), לכן הצל נופל קדימה, לכיוון המצלמה, כמו בתמונת ההמחשה.
        // הצד הקדמי של התותח מקבל אור מילוי חם כדי שלא ייראה כהה.
        jungle: { bg: 0x6f7a3e, tint: [0xe6cca0, 0x8a6a3a, 0xd09048], sun: [0xffcf8a, 1.0], hemi: [0xf2dcb4, 0x6e5832, 0.42],
                  rim: [0xffb860, 1.1], fill: [0xffdcb0, 0.48], key: [0xffd090, 0.14], krim: [0xffb050, 0.55],
                  sunPos: [-10, 30, -22], shadow: 0.55 }
    };
    let mapUsesWallpaper = false;
    // גווני תאורה לתותחים לפי המפה: שמיים מלמעלה, החזר אור מהקרקע מלמטה, ואור קצה
    const cannonTint = { sky: { value: new THREE.Color(0xffc890) }, ground: { value: new THREE.Color(0x6f9a48) }, rim: { value: new THREE.Color(0xffb060) } };
    function setCannonTint(sky, ground, rim) { cannonTint.sky.value.set(sky); cannonTint.ground.value.set(ground); cannonTint.rim.value.set(rim); }
    let classicBlobRef = null, cannonLook = 'classic';   // צל רך מתחת לתותח, רק במפת טפט
    function updateWallpaperBlob() {
        if (classicBlobRef) classicBlobRef.visible = false;   // הכתם העגול הוסר - נשאר רק הצל האמיתי של השמש
    }
    let wallpaperTex = null;
    // התמונה מצוירת על משטח אחד שממלא את המסך, בצבעים המקוריים בדיוק (בלי עיבוד התאורה של הסצנה)
    const wallpaperMat = new THREE.ShaderMaterial({
        uniforms: { map: { value: null }, uvT: { value: new THREE.Matrix3() } },
        vertexShader: 'uniform mat3 uvT; varying vec2 vUv; void main(){ vUv = (uvT * vec3(uv, 1.0)).xy; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
        fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ gl_FragColor = texture2D(map, vUv); }',
        depthTest: false, depthWrite: false, toneMapped: false, fog: false
    });
    const wallpaperGeo = new THREE.PlaneGeometry(2, 2);
    function fitWallpaper() {   // ממלא את כל המסך בלי מתיחה (חותך מהצדדים, או מהשמיים למעלה)
        const t = wallpaperTex;
        if (!t || !t.image) return;
        const imgA = t.image.width / t.image.height, scrA = camera.aspect;
        if (scrA < imgA) { t.repeat.set(scrA / imgA, 1); t.offset.set((1 - scrA / imgA) / 2, 0); }
        else { t.repeat.set(1, imgA / scrA); t.offset.set(0, 0); }
        wallpaperBaseX = t.offset.x;
        t.updateMatrix();
        wallpaperMat.uniforms.uvT.value.copy(t.matrix);
    }
    // המצלמה זזה קצת עם התותח. התמונה זזה איתה בדיוק כמו החול שליד התותח, כדי שהסלעים, הצללים והתותח
    // יישארו צמודים לחול המצויר (בלי זה העולם נראה כאילו מחליק מעל התמונה).
    let wallpaperBaseX = 0;
    const wallpaperProbe = new THREE.Vector3();
    function panWallpaper() {
        const t = wallpaperTex;
        if (!t || !t.image) return;
        wallpaperProbe.set(0, 0, 0).project(camera);
        const maxX = 1 - t.repeat.x;
        t.offset.x = Math.min(maxX, Math.max(0, wallpaperBaseX - wallpaperProbe.x * 0.5 * t.repeat.x));
        t.updateMatrix();
        wallpaperMat.uniforms.uvT.value.copy(t.matrix);
    }
    window.addEventListener('resize', fitWallpaper);
    let lightDefaults = null, mapShadowGround = null;
    function restoreLightDefaults() {
        if (!lightDefaults) {
            lightDefaults = { rimPos: rimLight.position.clone(), rimCol: rimLight.color.getHex(), rimI: rimLight.intensity,
                fillCol: fillLight.color.getHex(), fillI: fillLight.intensity, sunPos: sunLight.position.clone(),
                shTop: sunLight.shadow.camera.top, shBottom: sunLight.shadow.camera.bottom };
            return;
        }
        rimLight.position.copy(lightDefaults.rimPos); rimLight.color.set(lightDefaults.rimCol); rimLight.intensity = lightDefaults.rimI;
        fillLight.color.set(lightDefaults.fillCol); fillLight.intensity = lightDefaults.fillI;
        sunLight.position.copy(lightDefaults.sunPos);
        sunLight.shadow.camera.top = lightDefaults.shTop; sunLight.shadow.camera.bottom = lightDefaults.shBottom;
        sunLight.shadow.camera.updateProjectionMatrix();
    }
    function buildWallpaperMap(mapId) {
        mapUsesWallpaper = true;
        const L = WALLPAPER_LIGHTS[mapId] || WALLPAPER_LIGHTS.sand;
        scene.background = new THREE.Color(L.bg);   // עד שהתמונה נטענת
        new THREE.TextureLoader().load(MAP_WALLPAPERS[mapId], tex => {
            if (builtMapId !== mapId) { tex.dispose(); return; }
            tex.generateMipmaps = false;
            tex.minFilter = THREE.LinearFilter;
            if (wallpaperTex) wallpaperTex.dispose();
            wallpaperTex = tex;
            wallpaperMat.uniforms.map.value = tex;
            fitWallpaper();
            matchCannonsToWallpaper(mapId, tex.image);
            setDustColorFromImage(tex.image);
            setGradeFromImage(tex.image);
            if (CLASSIC_TOON_ON && mapShadowGround) {   // צל בצבע חום-חם של הצללים בציור (לא שחור), כמו בטפט המצויר
                mapShadowGround.material.color.copy(avgImageColor(tex.image, 0.7, 1.0, 0.42)).multiplyScalar(mapId === 'sand' ? 0.06 : 0.55);   // בקרקע כהה (הר געש) הצל חייב להיות כהה מאוד
            }
            const bg = new THREE.Mesh(wallpaperGeo, wallpaperMat);
            bg.frustumCulled = false;
            bg.renderOrder = -1000;
            bg.userData.keep = true;
            mapGroup.add(bg);
        });
        // קרקע שקופה: לא רואים אותה, רק את הצללים שנופלים עליה (התותח נוסע על החול שבתמונה)
        const shadowGround = mapShadowGround = new THREE.Mesh(new THREE.PlaneGeometry(60, 90), new THREE.ShadowMaterial({ opacity: L.shadow, depthWrite: false }));   // לא חוסם את האבק (אחרת חותך אותו בקו ישר)
        shadowGround.rotation.x = -Math.PI / 2;
        shadowGround.position.y = 0.0;
        shadowGround.receiveShadow = true;
        mapGroup.add(shadowGround);
        scene.fog.near = 55; scene.fog.far = 340;
        // תאורת שקיעה שמתאימה לתמונה: שמש חמה, אור אחורי כתום מימין (השמש שמאחורי הפירמידה),
        // השתקפות חול חמה מלמטה ומילוי סגלגל מהעננים. רק במפה הזאת - המפות האחרות מחזירות את הרגיל.
        restoreLightDefaults();
        setCannonTint(L.tint[0], L.tint[1], L.tint[2]);
        sunLight.color.set(L.sun[0]);
        sunLight.intensity = L.sun[1];
        sunLight.position.set(L.sunPos[0], L.sunPos[1], L.sunPos[2]);
        if (L.sunPos[2] < 0) {   // שמש מאחור: מסובבים את אזור הצללים כך שיכסה את הסלעים הרחוקים
            sunLight.shadow.camera.top = -lightDefaults.shBottom; sunLight.shadow.camera.bottom = -lightDefaults.shTop;
            sunLight.shadow.camera.updateProjectionMatrix();
        }
        hemiLight.color.set(L.hemi[0]);
        hemiLight.groundColor.set(L.hemi[1]);
        hemiLight.intensity = L.hemi[2];
        rimLight.position.set(10, 8, -30);
        rimLight.color.set(L.rim[0]);
        rimLight.intensity = L.rim[1];
        fillLight.color.set(L.fill[0]);
        fillLight.intensity = L.fill[1];
    }

    // ==========================================
    // התותחים 'שייכים' למפה: ההשתקפות במתכת והגוונים של התאורה נלקחים מתמונת הרקע עצמה.
    // נעשה פעם אחת כשהמפה נטענת (קנבס קטן + PMREM), בלי שום עלות בזמן המשחק.
    // המדבר שומר על השתקפות השקיעה שצוירה ביד (MAP_PAINTED_ENV).
    // ==========================================
    const MAP_PAINTED_ENV = {};
    let mapEnvTex = null;
    function wallpaperEnvFromImage(img) {
        const c = document.createElement('canvas'); c.width = 256; c.height = 128;
        const g = c.getContext('2d');
        const band = (sy, sh, dy, dh) => {   // חצי שמאלי רגיל, חצי ימני הפוך: מעטפת רציפה בלי תפר
            g.drawImage(img, 0, sy, img.width, sh, 0, dy, 128, dh);
            g.save(); g.translate(256, 0); g.scale(-1, 1); g.drawImage(img, 0, sy, img.width, sh, 0, dy, 128, dh); g.restore();
        };
        band(0, img.height * 0.55, 0, 64);                      // למעלה: שמיים ועצים
        band(img.height * 0.62, img.height * 0.38, 64, 64);     // למטה: האדמה
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 64, 256, 64);   // הקרקע מחזירה פחות אור מהשמיים
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
        const pm = new THREE.PMREMGenerator(renderer);
        const env = pm.fromEquirectangular(t).texture;
        t.dispose(); pm.dispose();
        return env;
    }
    function avgImageColor(img, y0, y1, maxCh) {   // צבע ממוצע של רצועה בתמונה, מנורמל לבהירות קבועה
        const c = document.createElement('canvas'); c.width = 16; c.height = 8;
        const g = c.getContext('2d');
        g.drawImage(img, 0, img.height * y0, img.width, img.height * (y1 - y0), 0, 0, 16, 8);
        const d = g.getImageData(0, 0, 16, 8).data; let r = 0, gg = 0, b = 0;
        for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
        const m = Math.max(r, gg, b, 1);
        return new THREE.Color(r / m * maxCh, gg / m * maxCh, b / m * maxCh);
    }
    function applyMapEnv() {   // מחליף את ההשתקפות בכל חומרי התותחים (גם אלה שנטענים אחר כך)
        try {
            const env = MAP_PAINTED_ENV[builtMapId] ? null : mapEnvTex;
            const fix = m => {
                if (!m || !m.isMeshStandardMaterial) return;
                if (m.userData.envOrig === undefined) { if (!m.envMap) return; m.userData.envOrig = m.envMap; }
                const want = env || m.userData.envOrig;
                if (m.envMap !== want) { m.envMap = want; m.needsUpdate = true; }
            };
            cannonGroup.traverse(o => { if (o.material) [].concat(o.material).forEach(fix); });
            armored.swaps.forEach(sw => { fix(sw.classic); fix(sw.armored); });
            idleRedraw(30);
        } catch (e) { /* התותח עוד לא נבנה - ייקרא שוב כשהוא נטען */ }
    }
    function matchCannonsToWallpaper(mapId, img) {
        if (MAP_PAINTED_ENV[mapId] || !img) { applyMapEnv(); return; }
        try {
            const env = wallpaperEnvFromImage(img);
            if (mapEnvTex) mapEnvTex.dispose();
            mapEnvTex = env;
            // גוון 'שמיים' מהחלק העליון של התמונה וגוון 'קרקע' מהחלק התחתון
            const sky = avgImageColor(img, 0, 0.35, 0.92), ground = avgImageColor(img, 0.62, 1, 0.55);
            cannonTint.sky.value.copy(sky); cannonTint.ground.value.copy(ground);
            hemiLight.color.copy(sky); hemiLight.groundColor.copy(ground).multiplyScalar(0.8);
        } catch (e) { console.warn('wallpaper env failed', e); }
        applyMapEnv();
    }

    let builtMapId = null;
    function buildMap(mapId) {
        idleRedraw(30);
        if (!MAPS[mapId]) mapId = 'sand';
        // המפה סטטית: אין סיבה לבנות אותה מחדש בכל התחלת משחק (בנייה = גיאומטריות, טקסטורות והעלאה למעבד הגרפי).
        if (mapId === builtMapId && mapGroup.children.length) return;
        builtMapId = mapId;
        if (cannonLightRefs) addCannonLighting(mapId === 'sand' ? 'desert' : mapId);   // האור של התותח מתחלף עם המפה
        clearMapGroup();
        buildWallpaperMap(mapId);
        updateWallpaperBlob();
    }

    buildMap(selectedMap);

    // ==========================================
    // 4. עיצוב התותח - 3D DETAIL PASS
    // ==========================================
    const cannonGroup = new THREE.Group();
    // גודל התותח
    const CANNON_BASE_SCALE = 1.14;
    let CANNON_SCALE = CANNON_BASE_SCALE;

    // גוף תלת-ממדי עם קצוות מעוגלים.
    function createRoundedBoxGeometry(width, height, depth, radius, bevelSize = 0.08, bevelSegments = 2) {
        const shape = new THREE.Shape();
        const x = -width / 2;
        const y = -height / 2;
        const w = width;
        const h = height;
        const r = Math.min(radius, width / 2, height / 2);

        shape.moveTo(x + r, y);
        shape.lineTo(x + w - r, y);
        shape.quadraticCurveTo(x + w, y, x + w, y + r);
        shape.lineTo(x + w, y + h - r);
        shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        shape.lineTo(x + r, y + h);
        shape.quadraticCurveTo(x, y + h, x, y + h - r);
        shape.lineTo(x, y + r);
        shape.quadraticCurveTo(x, y, x + r, y);

        const geometry = new THREE.ExtrudeGeometry(shape, {
            depth,
            bevelEnabled: true,
            bevelSegments,
            steps: 1,
            bevelSize,
            bevelThickness: bevelSize
        });

        geometry.center();
        geometry.computeVertexNormals();
        return geometry;
    }

    function addCannonPart(geometry, material, position, cast = true, receive = true) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.copy(position);
        mesh.castShadow = cast;
        mesh.receiveShadow = receive;
        cannonGroup.add(mesh);
        return mesh;
    }

    // חומרים שונים כדי שהמתכת, הגומי והצבע לא ייראו כמו חומר אחד.
    const darkMetalMat = new THREE.MeshStandardMaterial({
        color: 0x18232d,
        roughness: 0.50,
        metalness: 0.55
    });

    const bodyMetalMat = new THREE.MeshPhysicalMaterial({
        color: 0x6a7686,   // פלדה מוברשת בגוון שמפניה (כמו בתמונת ההמחשה)
        roughness: 0.46,
        metalness: 0.60,
        clearcoat: 0.05,
        clearcoatRoughness: 0.55
    });

    const edgeMetalMat = new THREE.MeshPhysicalMaterial({
        color: 0x5a6574,
        roughness: 0.42,
        metalness: 0.70,
        clearcoat: 0.03,
        clearcoatRoughness: 0.55
    });

    const rubberMat = new THREE.MeshStandardMaterial({
        color: 0x101417,
        roughness: 0.96,
        metalness: 0.01
    });

    const hubMat = new THREE.MeshStandardMaterial({
        color: 0x778994,
        roughness: 0.48,
        metalness: 0.62
    });

    const boltMat = new THREE.MeshStandardMaterial({
        color: 0x9aa7ae,
        roughness: 0.46,
        metalness: 0.65
    });

    // ==========================================================
    // עורות צבועים לתותחים: כל הפרטים (לוחות, ברגים, פתחים, שחיקה, אבק, צל רך) מצוירים על תמונה
    // שעוטפת את החלק, + מפת בליטות לעומק. מצוירים פעם אחת בחדות גבוהה ונשמרים מוקטנים (חוסך זיכרון גרפיקה).
    // ==========================================================
    function skinTools(SW, SH, base, seed0) {
        const cc = document.createElement('canvas'); cc.width = SW; cc.height = SH;
        const hc = document.createElement('canvas'); hc.width = SW; hc.height = SH;
        const c = cc.getContext('2d'), h = hc.getContext('2d');
        c.fillStyle = base; c.fillRect(0, 0, SW, SH); h.fillStyle = 'rgb(128,128,128)'; h.fillRect(0, 0, SW, SH);
        let seed = seed0 || 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        const groove = (x1, y1, x2, y2, w = 3) => {
            c.lineCap = h.lineCap = 'butt';
            c.strokeStyle = 'rgba(255,235,190,0.28)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x1 + 1.7, y1 + 1.7); c.lineTo(x2 + 1.7, y2 + 1.7); c.stroke();
            c.strokeStyle = 'rgba(12,9,5,0.95)'; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
            h.strokeStyle = 'rgb(40,40,40)'; h.lineWidth = w + 0.6; h.beginPath(); h.moveTo(x1, y1); h.lineTo(x2, y2); h.stroke();
        };
        const rectG = (x, y, w, hh) => { groove(x, y, x + w, y); groove(x + w, y, x + w, y + hh); groove(x + w, y + hh, x, y + hh); groove(x, y + hh, x, y); };
        const bolt = (x, y, r = 3.4, tint) => {
            const t = tint || [220, 200, 150];
            const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, 0.2, x, y, r);
            g.addColorStop(0, `rgb(${t[0]},${t[1]},${t[2]})`); g.addColorStop(0.5, `rgb(${t[0] * 0.55 | 0},${t[1] * 0.55 | 0},${t[2] * 0.55 | 0})`); g.addColorStop(1, 'rgb(30,26,20)');
            c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
            const gh = h.createRadialGradient(x, y, 0, x, y, r); gh.addColorStop(0, 'rgb(230,230,230)'); gh.addColorStop(1, 'rgb(128,128,128)');
            h.fillStyle = gh; h.beginPath(); h.arc(x, y, r, 0, Math.PI * 2); h.fill();
        };
        const vent = (x, y, w, hh, n, light) => {
            const L = light || [150, 128, 80];
            c.fillStyle = 'rgba(12,9,5,0.92)'; c.fillRect(x, y, w, hh); h.fillStyle = 'rgb(30,30,30)'; h.fillRect(x, y, w, hh);
            for (let i = 0; i < n; i++) {
                const yy = y + (i + 0.5) * hh / n;
                const g = c.createLinearGradient(0, yy - hh / n * 0.4, 0, yy + hh / n * 0.4);
                g.addColorStop(0, `rgb(${L[0]},${L[1]},${L[2]})`); g.addColorStop(1, `rgb(${L[0] * 0.37 | 0},${L[1] * 0.37 | 0},${L[2] * 0.37 | 0})`);
                c.fillStyle = g; c.fillRect(x + 2, yy - hh / n * 0.3, w - 4, hh / n * 0.55);
                h.fillStyle = 'rgb(150,150,150)'; h.fillRect(x + 2, yy - hh / n * 0.3, w - 4, hh / n * 0.55);
                c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(x + 2, yy + hh / n * 0.25, w - 4, hh / n * 0.18);
            }
            rectG(x - 1, y - 1, w + 2, hh + 2);
        };
        const grime = (w, hh, k, dust) => {
            const D = dust || [205, 170, 110];
            const g = c.createLinearGradient(0, 0, 0, hh);
            g.addColorStop(0, 'rgba(255,230,170,0.10)'); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(20,12,4,${k})`);
            c.fillStyle = g; c.fillRect(-8, -8, w + 16, hh + 16);
            for (let i = 0; i < w * hh / 140; i++) {
                const x = rnd() * w, y = hh * (0.55 + 0.45 * Math.pow(rnd(), 0.6)), r = 0.6 + rnd() * 2.2;
                c.fillStyle = `rgba(${D[0] + rnd() * 30 | 0},${D[1] + rnd() * 25 | 0},${D[2] + rnd() * 20 | 0},${0.10 + rnd() * 0.22})`;
                c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
            }
            for (let i = 0; i < 10; i++) {
                const x = rnd() * w, y = rnd() * hh, r = 8 + rnd() * 22;
                const gg = c.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, 'rgba(30,20,8,0.16)'); gg.addColorStop(1, 'rgba(30,20,8,0)');
                c.fillStyle = gg; c.fillRect(x - r, y - r, r * 2, r * 2);
            }
        };
        const edgeAO = (w, hh, k) => {
            [[0, 0, 0, 1], [0, hh, 0, -1], [0, 0, 1, 0], [w, 0, -1, 0]].forEach(([x1, y1, nx, ny]) => {
                const g = c.createLinearGradient(x1, y1, x1 + nx * 26, y1 + ny * 26);
                g.addColorStop(0, `rgba(12,8,4,${k})`); g.addColorStop(1, 'rgba(12,8,4,0)');
                c.fillStyle = g;
                c.fillRect(Math.min(x1, x1 + nx * 26) - (nx ? 0 : 8), Math.min(y1, y1 + ny * 26) - (ny ? 0 : 8), nx ? 26 : w + 16, ny ? 26 : hh + 16);
            });
        };
        const edgeWear = (w, hh) => {
            for (let i = 0; i < (w + hh) / 8; i++) {
                const s = Math.floor(rnd() * 4), t = rnd();
                const x = s === 0 ? t * w : s === 1 ? w - rnd() * 6 : s === 2 ? t * w : rnd() * 6;
                const y = s === 0 ? rnd() * 6 : s === 1 ? t * hh : s === 2 ? hh - rnd() * 6 : t * hh;
                c.fillStyle = `rgba(205,195,175,${0.25 + rnd() * 0.35})`; c.fillRect(x, y, 1 + rnd() * 4, 1 + rnd() * 2);
            }
        };
        const scratches = (w, hh, n) => {
            for (let i = 0; i < n; i++) {
                const x = rnd() * w, y = rnd() * hh, a = (rnd() < 0.7 ? 0.25 : 1.9) + (rnd() - 0.5) * 0.5, l = 6 + rnd() * 26;
                c.strokeStyle = `rgba(215,205,180,${0.18 + rnd() * 0.25})`; c.lineWidth = 0.7;
                c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
            }
        };
        const label = (x, y, w, hh, text, col) => {
            c.fillStyle = 'rgba(25,20,12,0.85)'; c.fillRect(x, y, w, hh);
            c.fillStyle = col || 'rgb(225,190,90)'; c.font = `bold ${Math.round(hh * 0.68)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(text, x + w / 2, y + hh / 2 + 0.5); rectG(x, y, w, hh);
        };
        return { cc, hc, c, h, rnd, groove, rectG, bolt, vent, grime, edgeAO, edgeWear, scratches, label };
    }
    // מקטין קנבס (ציור חד -> שמירה קטנה)
    function skinShrink(src, w, h) {
        if (src.width === w && src.height === h) return src;
        const d = document.createElement('canvas'); d.width = w; d.height = h;
        const x = d.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); return d;
    }
    function skinNormal(hcanvas, k, wrap) {
        const SW = hcanvas.width, SH = hcanvas.height, hd = hcanvas.getContext('2d').getImageData(0, 0, SW, SH).data;
        const nc = document.createElement('canvas'); nc.width = SW; nc.height = SH;
        const nx = nc.getContext('2d'), img = nx.createImageData(SW, SH), nd = img.data;
        const Hh = wrap ? (x, y) => hd[(((y + SH) % SH) * SW + ((x + SW) % SW)) * 4] / 255
                        : (x, y) => hd[(Math.min(SH - 1, Math.max(0, y)) * SW + Math.min(SW - 1, Math.max(0, x))) * 4] / 255;
        for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
            const dx = (Hh(x + 1, y) - Hh(x - 1, y)) * k, dy = (Hh(x, y + 1) - Hh(x, y - 1)) * k;
            const l = Math.hypot(dx, dy, 1), i = (y * SW + x) * 4;
            nd[i] = (-dx / l * 0.5 + 0.5) * 255; nd[i + 1] = (dy / l * 0.5 + 0.5) * 255; nd[i + 2] = (1 / l * 0.5 + 0.5) * 255; nd[i + 3] = 255;
        }
        nx.putImageData(img, 0, 0);
        return nc;
    }
    // סיום: מקטינים את הצבע ל-(cw,ch) ואת הבליטות לחצי מזה
    function skinFinish(T, cw, ch, nk, wrap) {
        const map = new THREE.CanvasTexture(skinShrink(T.cc, cw, ch)); map.encoding = THREE.sRGBEncoding; map.anisotropy = 4;
        const nmap = new THREE.CanvasTexture(skinNormal(skinShrink(T.hc, Math.max(8, cw >> 1), Math.max(8, ch >> 1)), nk, wrap)); nmap.anisotropy = 4;
        if (wrap) { map.wrapS = nmap.wrapS = THREE.RepeatWrapping; }
        return { map, nmap };
    }
    // עור לקופסה מעוגלת: חזית, גב, גג, צד (שני הצדדים זהים), תחתית כהה. paint = { front, back, top, side }
    function makeBoxSkin(W, H, D, PX, base, paint, seed, outScale) {
        const G = 10;
        const fw = Math.ceil(W * PX), fh = Math.ceil(H * PX), dw = Math.ceil(D * PX);
        const R = { front: { x: G, y: G, w: fw, h: fh }, back: { x: G * 2 + fw, y: G, w: fw, h: fh },
            top: { x: G, y: G * 2 + fh, w: fw, h: dw }, side: { x: G * 2 + fw, y: G * 2 + fh, w: dw, h: fh } };
        R.bottom = { x: R.side.x + 8, y: R.side.y + fh + G + 6, w: 4, h: 4 };
        const SW = Math.max(R.back.x + fw, R.side.x + dw) + G, SH = Math.max(R.top.y + dw, R.bottom.y + 10) + G;
        const T = skinTools(SW, SH, base, seed);
        ['front', 'back', 'top', 'side'].forEach(k => {
            if (!paint[k]) return;
            const r = R[k];
            T.c.save(); T.h.save();
            T.c.beginPath(); T.c.rect(r.x - 8, r.y - 8, r.w + 16, r.h + 16); T.c.clip(); T.h.beginPath(); T.h.rect(r.x - 8, r.y - 8, r.w + 16, r.h + 16); T.h.clip();
            T.c.translate(r.x, r.y); T.h.translate(r.x, r.y);
            paint[k](r.w, r.h, T);
            T.c.restore(); T.h.restore();
        });
        T.c.fillStyle = 'rgb(18,14,9)'; T.c.fillRect(R.bottom.x - 4, R.bottom.y - 4, 12, 12);
        const sc = outScale || 1, cw = Math.round(SW * sc), ch = Math.round(SH * sc);
        const out = skinFinish(T, cw, ch, 2.2, false);
        out.R = R; out.PX = PX; out.SW = SW; out.SH = SH;
        return out;
    }
    // מיפוי קופסה מעוגלת לעור (כל משטח לפי הכיוון שלו)
    function applyBoxSkinUV(geo, skin, W, H, D) {
        const pos = geo.attributes.position, nor = geo.attributes.normal, n = pos.count, uv = new Float32Array(n * 2);
        const { R, PX, SW, SH } = skin;
        for (let i = 0; i < n; i++) {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), nX = nor.getX(i), nY = nor.getY(i), nZ = nor.getZ(i);
            const ax = Math.abs(nX), ay = Math.abs(nY), az = Math.abs(nZ);
            let r, u, v;
            if (az >= ax && az >= ay) { r = nZ > 0 ? R.front : R.back; u = (nZ > 0 ? x : -x) + W / 2; v = H / 2 - y; }
            else if (ax >= ay) { r = R.side; u = (nX > 0 ? -z : z) + D / 2; v = H / 2 - y; }
            else if (nY > 0) { r = R.top; u = x + W / 2; v = z + D / 2; }
            else { r = R.bottom; u = 0; v = 0; }
            uv[i * 2] = (r.x + u * (r === R.bottom ? 0 : PX)) / SW; uv[i * 2 + 1] = 1 - (r.y + v * (r === R.bottom ? 0 : PX)) / SH;
        }
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    function skinMaterial(skin, opt) {
        return new THREE.MeshStandardMaterial(Object.assign({ map: skin.map, normalMap: skin.nmap, normalScale: new THREE.Vector2(0.9, 0.9) }, opt));
    }

    // ---- עור התותח הקלאסי ----
    const CLASSIC_SKIN = false;   // הקלאסי חזר למראה של גרסה 218 (גוף אפור עם שרטוטים, כיפה כחולה בלי שרטוטים)
    function makeClassicBodySkin(W, H, D) {
        const BL = [205, 215, 225];
        return makeBoxSkin(W, H, D, 190, 'rgb(132,144,152)', {
            front: (w, hh, T) => {
                const c = T.c, h = T.h, m = 20, my = 14;
                T.rectG(m, my, w - m * 2, hh - my * 2);
                // סבכה רחבה במרכז (חורים עגולים)
                const gx = w * 0.30, gw = w * 0.40, gy = hh * 0.30, gh = hh * 0.42;
                c.fillStyle = 'rgba(14,16,18,0.92)'; c.fillRect(gx, gy, gw, gh); h.fillStyle = 'rgb(40,40,40)'; h.fillRect(gx, gy, gw, gh);
                for (let y = gy + 6; y < gy + gh - 3; y += 9) for (let x = gx + 6 + ((y / 9 | 0) % 2) * 4.5; x < gx + gw - 3; x += 9) {
                    c.fillStyle = 'rgb(120,134,144)'; c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill();
                    c.fillStyle = 'rgb(8,9,10)'; c.beginPath(); c.arc(x + 0.6, y + 0.6, 2.1, 0, Math.PI * 2); c.fill();
                    h.fillStyle = 'rgb(150,150,150)'; h.beginPath(); h.arc(x, y, 3, 0, Math.PI * 2); h.fill(); h.fillStyle = 'rgb(30,30,30)'; h.beginPath(); h.arc(x, y, 2.1, 0, Math.PI * 2); h.fill();
                }
                T.rectG(gx - 2, gy - 2, gw + 4, gh + 4);
                // שני פנסים עגולים
                [w * 0.17, w * 0.83].forEach(x => {
                    const y = hh * 0.50, r = hh * 0.17;
                    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
                    g.addColorStop(0, 'rgb(255,250,225)'); g.addColorStop(0.45, 'rgb(250,215,140)'); g.addColorStop(1, 'rgb(110,80,40)');
                    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
                    c.strokeStyle = 'rgb(30,34,38)'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, r + 2, 0, Math.PI * 2); c.stroke();
                    h.fillStyle = 'rgb(175,175,175)'; h.beginPath(); h.arc(x, y, r, 0, Math.PI * 2); h.fill();
                    h.strokeStyle = 'rgb(60,60,60)'; h.lineWidth = 4; h.beginPath(); h.arc(x, y, r + 2, 0, Math.PI * 2); h.stroke();
                });
                T.label(w / 2 - 30, hh * 0.76, 60, 18, 'CL-01', 'rgb(235,240,245)');
                for (let x = m + 10; x < w - m - 4; x += 20) { T.bolt(x, my + 7, 2.6, BL); T.bolt(x, hh - my - 7, 2.6, BL); }
                T.scratches(w, hh, 40); T.edgeWear(w, hh); T.grime(w, hh, 0.45); T.edgeAO(w, hh, 0.35);
            },
            back: (w, hh, T) => {
                const m = 20, my = 14; T.rectG(m, my, w - m * 2, hh - my * 2);
                T.vent(w * 0.2, hh * 0.3, w * 0.22, hh * 0.4, 4, [150, 165, 175]); T.vent(w * 0.58, hh * 0.3, w * 0.22, hh * 0.4, 4, [150, 165, 175]);
                T.scratches(w, hh, 30); T.edgeWear(w, hh); T.grime(w, hh, 0.45); T.edgeAO(w, hh, 0.35);
            },
            side: (w, hh, T) => {
                const m = 18, my = 12; T.rectG(m, my, w - m * 2, hh - my * 2);
                T.rectG(w * 0.25, hh * 0.24, w * 0.5, hh * 0.52);
                [[w * 0.25 + 6, hh * 0.24 + 6], [w * 0.75 - 6, hh * 0.24 + 6], [w * 0.25 + 6, hh * 0.76 - 6], [w * 0.75 - 6, hh * 0.76 - 6]].forEach(([x, y]) => T.bolt(x, y, 3, BL));
                const c = T.c; c.fillStyle = 'rgba(235,240,245,0.75)';   // חץ מסומן
                c.beginPath(); c.moveTo(w * 0.40, hh * 0.50); c.lineTo(w * 0.56, hh * 0.50); c.lineTo(w * 0.56, hh * 0.42); c.lineTo(w * 0.64, hh * 0.53); c.lineTo(w * 0.56, hh * 0.64); c.lineTo(w * 0.56, hh * 0.56); c.lineTo(w * 0.40, hh * 0.56); c.fill();
                T.scratches(w, hh, 25); T.edgeWear(w, hh); T.grime(w, hh, 0.5); T.edgeAO(w, hh, 0.35);
            },
            top: (w, hh, T) => {
                const c = T.c, h = T.h, m = 20;
                T.rectG(m, m, w - m * 2, hh - m * 2);
                // משטח יהלומים מחוספס בקדמת הגג
                for (let y = hh * 0.66; y < hh - m - 6; y += 10) for (let x = m + 8 + ((y / 10 | 0) % 2) * 5; x < w - m - 8; x += 10) {
                    c.save(); c.translate(x, y); c.rotate((((x + y) / 10 | 0) % 2) ? 0.6 : -0.6);
                    c.fillStyle = 'rgba(190,205,215,0.45)'; c.fillRect(-3.5, -1, 7, 2); c.restore();
                    h.fillStyle = 'rgb(165,165,165)'; h.fillRect(x - 3, y - 1, 6, 2);
                }
                // שני מכסים עם ידיות
                [w * 0.18, w * 0.62].forEach(x => {
                    const hw = w * 0.20, hy = m + 14, hh2 = hh * 0.40;
                    T.rectG(x, hy, hw, hh2);
                    c.fillStyle = 'rgb(40,46,52)'; c.fillRect(x + hw / 2 - 18, hy + hh2 / 2 - 4, 36, 8); h.fillStyle = 'rgb(200,200,200)'; h.fillRect(x + hw / 2 - 18, hy + hh2 / 2 - 4, 36, 8);
                    [[x + 6, hy + 6], [x + hw - 6, hy + 6], [x + 6, hy + hh2 - 6], [x + hw - 6, hy + hh2 - 6]].forEach(([bx, by]) => T.bolt(bx, by, 2.6, BL));
                });
                T.scratches(w, hh, 45); T.edgeWear(w, hh); T.edgeAO(w, hh, 0.35);
                for (let i = 0; i < 140; i++) { c.fillStyle = `rgba(215,180,120,${0.08 + T.rnd() * 0.18})`; c.beginPath(); c.arc(T.rnd() * w, T.rnd() * hh, 0.6 + T.rnd() * 1.8, 0, Math.PI * 2); c.fill(); }
            }
        }, 11);
    }
    // כיפת זכוכית: מסגרת מתכת (צלעות + טבעת), השתקפות רכה ולכלוך בבסיס. מוכפל בצבע הכחול של הכיפה.
    function makeClassicDomeSkin() {
        const SW = 1024, SH = 512, T = skinTools(SW, SH, 'rgb(235,240,245)', 13), { c, h, rnd } = T;
        // v=0 בבסיס (תחתית התמונה), v=1 בקודקוד (ראש התמונה)
        const rib = (x1, y1, x2, y2, w) => {
            c.strokeStyle = 'rgb(70,78,86)'; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
            c.strokeStyle = 'rgba(220,230,240,0.55)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x1 - w * 0.3, y1); c.lineTo(x2 - w * 0.3, y2); c.stroke();
            h.strokeStyle = 'rgb(210,210,210)'; h.lineWidth = w; h.beginPath(); h.moveTo(x1, y1); h.lineTo(x2, y2); h.stroke();
        };
        for (let i = 0; i < 6; i++) { const x = (i + 0.5) * SW / 6; rib(x, SH * 0.12, x, SH, 14); }
        rib(0, SH * 0.55, SW, SH * 0.55, 12); rib(0, SH * 0.97, SW, SH * 0.97, 16);
        c.fillStyle = 'rgb(70,78,86)'; c.fillRect(0, 0, SW, SH * 0.12);   // כובע מתכת קטן בקודקוד
        h.fillStyle = 'rgb(200,200,200)'; h.fillRect(0, 0, SW, SH * 0.12);
        for (let i = 0; i < 24; i++) T.bolt((i + 0.5) * SW / 24, SH * 0.97, 3, [210, 220, 230]);
        // השתקפות רכה (פס בהיר אלכסוני) בכל פלח
        for (let i = 0; i < 6; i++) {
            const x = (i + 0.2) * SW / 6, g = c.createLinearGradient(x, 0, x + 50, 0);
            g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
            c.fillStyle = g; c.fillRect(x, SH * 0.18, 50, SH * 0.32);
        }
        const g = c.createLinearGradient(0, SH * 0.7, 0, SH); g.addColorStop(0, 'rgba(60,45,25,0)'); g.addColorStop(1, 'rgba(60,45,25,0.45)');
        c.fillStyle = g; c.fillRect(0, SH * 0.7, SW, SH * 0.3);
        for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(200,170,120,${0.10 + rnd() * 0.2})`; c.beginPath(); c.arc(rnd() * SW, SH * (0.75 + rnd() * 0.25), 0.8 + rnd() * 2, 0, Math.PI * 2); c.fill(); }
        return skinFinish(T, 512, 256, 2.0, true);
    }
    // מתכת מוברשת כללית לקנים ולפס הכיפה (מוכפלת בצבעים הקיימים שלהם)
    function makeClassicMetalSkin() {
        const SW = 256, SH = 512, T = skinTools(SW, SH, 'rgb(225,228,232)', 17), { c, rnd } = T;
        for (let i = 0; i < 500; i++) { const x = rnd() * SW, y = rnd() * SH, l = 20 + rnd() * 120, b = rnd() < 0.5 ? 255 : 60;
            c.strokeStyle = `rgba(${b},${b},${b},${0.05 + rnd() * 0.09})`; c.lineWidth = 0.6 + rnd(); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + l); c.stroke(); }
        for (let i = 0; i < 30; i++) { const x = rnd() * SW, y = rnd() * SH, r = 6 + rnd() * 16;
            const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(60,50,35,0.18)'); g.addColorStop(1, 'rgba(60,50,35,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
        return skinFinish(T, 256, 512, 1.5, true);
    }

    // גוף ראשי מעוגל.
    const classicBodyMesh = addCannonPart(
        createRoundedBoxGeometry(
            2.25,
            0.64,
            1.72,
            0.22,
            0.10,
            3
        ),
        bodyMetalMat,
        new THREE.Vector3(0, 0.34, 0)
    );
    if (CLASSIC_SKIN) {
        const sk = makeClassicBodySkin(2.45, 0.84, 1.92);
        applyBoxSkinUV(classicBodyMesh.geometry, sk, 2.45, 0.84, 1.92);
        classicBodyMesh.material = skinMaterial(sk, { roughness: 0.44, metalness: 0.32 });
        classicBodyMesh.material.userData.wantEnv = 0.9;
    }

    // מסגרת תחתונה שנותנת משקל ותחושת שלדה.
    addCannonPart(
        createRoundedBoxGeometry(
            1.86,
            0.24,
            1.44,
            0.09,
            0.05,
            2
        ),
        darkMetalMat,
        new THREE.Vector3(0, 0.04, 0)
    );

    // לוחות צד משוריינים וברגים.
    [-1, 1].forEach(side => {
        addCannonPart(
            createRoundedBoxGeometry(
                0.16,
                0.52,
                1.35,
                0.06,
                0.03,
                2
            ),
            edgeMetalMat,
            new THREE.Vector3(side * 1.06, 0.43, 0)
        );

        [-0.43, 0.43].forEach(z => {
            const bolt = new THREE.Mesh(
                new THREE.SphereGeometry(0.075, 10, 8),
                boltMat
            );
            bolt.position.set(side * 1.155, 0.51, z);
            bolt.castShadow = true;
            cannonGroup.add(bolt);
        });
    });

    // ==========================================================
    // צריח קלאסי: כיפה חלקה עם מעבר צבע וקנים כמו במקור, בלי בליטות.
    // כדי לא להכביד: כל הצריח ממוזג ל-2 רשתות בלבד (כחול + מתכת) והקנים לרשת אחת, צבעים דרך צבעי-קודקודים
    // (בלי טקסטורות, בלי אורות חדשים, בלי חומרי Physical). מיקומי הקנים, הרתיעה והירי לא השתנו.
    // ==========================================================
    function turMerge(parts) {
        const pos = [], nor = [], col = [], uvs = [];
        const tc = new THREE.Color();
        const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler();
        const vv = new THREE.Vector3(), ss = new THREE.Vector3();
        parts.forEach(pt => {
            const g = pt.geo.index ? pt.geo.toNonIndexed() : pt.geo.clone();
            if (pt.q) qq.copy(pt.q);
            else qq.setFromEuler(ee.set(pt.r ? pt.r[0] : 0, pt.r ? pt.r[1] : 0, pt.r ? pt.r[2] : 0));
            vv.set(pt.p[0], pt.p[1], pt.p[2]);
            ss.set(pt.s ? pt.s[0] : 1, pt.s ? pt.s[1] : 1, pt.s ? pt.s[2] : 1);
            m4.compose(vv, qq, ss);
            g.applyMatrix4(m4);
            const p = g.attributes.position.array, n = g.attributes.normal.array;
            for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
            const ua = g.attributes.uv ? g.attributes.uv.array : null;
            for (let i = 0; i < p.length / 3; i++) { uvs.push(ua ? ua[i * 2] : 0, ua ? ua[i * 2 + 1] : 0); }
            for (let i = 0; i < p.length; i += 3) {
                tc.set(typeof pt.c === 'function' ? pt.c(p[i], p[i + 1], p[i + 2]) : pt.c);
                col.push(tc.r, tc.g, tc.b);
            }
            g.dispose();
        });
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        return out;
    }

    const turBlueMat = new THREE.MeshStandardMaterial({
        color: 0xffffff, vertexColors: true, roughness: 0.50, metalness: 0.15,
        emissive: 0x04223a
    });
    const turMetalMat = new THREE.MeshStandardMaterial({
        color: 0xffffff, vertexColors: true, roughness: 0.55, metalness: 0.50
    });

    const TUR_R = 0.90, TUR_H = 0.90, TUR_N = 2.0, TUR_BASE_Y = 0.60;
    const _tc1 = new THREE.Color(), _tc2 = new THREE.Color();
    function turGrad(lo, hi, y0, y1) {
        return (x, y, z) => _tc1.setHex(lo).lerp(_tc2.setHex(hi), Math.min(Math.max((y - y0) / (y1 - y0), 0), 1));
    }
    // נקודה על פני הכיפה לפי זווית סיבוב (az) וזווית עלייה (t), עם נורמל.
    function turDomeAt(az, t, lift) {
        const k = 2 / TUR_N;
        const r = TUR_R * Math.pow(Math.cos(t), k), y = TUR_H * Math.pow(Math.sin(t), k);
        const nr = Math.pow(r / TUR_R, TUR_N - 1) / TUR_R, ny = Math.pow(y / TUR_H, TUR_N - 1) / TUR_H;
        const sa = Math.sin(az), ca = Math.cos(az);
        const n = new THREE.Vector3(sa * nr, ny, ca * nr).normalize();
        const p = new THREE.Vector3(sa * r, TUR_BASE_Y + y, ca * r).addScaledVector(n, lift || 0);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
        return { p: [p.x, p.y, p.z], q, r, y };
    }

    const turBlue = [], turMetal = [];

    // כיפה
    {
        const pts = [];
        const DN = 16;
        for (let i = 0; i <= DN; i++) {
            const t = (i / DN) * Math.PI / 2;
            pts.push(new THREE.Vector2(
                Math.max(TUR_R * Math.pow(Math.cos(t), 2 / TUR_N), 0.0001),
                TUR_H * Math.pow(Math.sin(t), 2 / TUR_N)
            ));
        }
        turBlue.push({
            geo: new THREE.LatheGeometry(pts, 36), p: [0, TUR_BASE_Y, 0],
            c: turGrad(0x010205, 0x08111e, TUR_BASE_Y, TUR_BASE_Y + TUR_H)   // כיפה שחורה מבריקה
        });
    }


    // טבעת פלדה כסופה מלוטשת בבסיס הכיפה (שפה עבה ומעוגלת + צווארון שטוח מתחתיה), כמו בתמונת ההמחשה
    turMetal.push({ geo: new THREE.TorusGeometry(TUR_R + 0.03, 0.10, 10, 48), p: [0, TUR_BASE_Y + 0.13, 0], r: [Math.PI / 2, 0, 0], c: 0xa4a6aa });
    turMetal.push({ geo: new THREE.CylinderGeometry(TUR_R + 0.07, TUR_R + 0.10, 0.10, 48), p: [0, TUR_BASE_Y + 0.08, 0], c: 0x7e8186 });

    if (CLASSIC_SKIN) {
        const ms = makeClassicMetalSkin();
        // כיפה שחורה חלקה: בלי עור מצויר (צלעות/השתקפויות היו מבהירות אותה). רק ברק עדין.
        Object.assign(turBlueMat, { roughness: 0.30, metalness: 0.2 }); turBlueMat.needsUpdate = true; turBlueMat.userData.wantEnv = 0.3;
        Object.assign(turMetalMat, { map: ms.map, normalMap: ms.nmap, roughness: 0.35, metalness: 0.7 }); turMetalMat.needsUpdate = true; turMetalMat.userData.wantEnv = 1.0;
    }
    const turBlueMesh = new THREE.Mesh(turMerge(turBlue), turBlueMat);
    turBlueMesh.castShadow = true;
    turBlueMesh.receiveShadow = true;
    cannonGroup.add(turBlueMesh);

    const turMetalMesh = new THREE.Mesh(turMerge(turMetal), turMetalMat);
    // הכיפה קצת פחות עמוקה מקדימה, כדי שהבסיס שלה לא יגלוש על הקצה הקדמי של הגוף
    turBlueMesh.scale.set(0.97, 1, 0.88);
    turMetalMesh.scale.set(0.97, 1, 0.88);
    turMetalMesh.castShadow = true;
    turMetalMesh.receiveShadow = true;
    cannonGroup.add(turMetalMesh);

    // תושבת ומכלול הקנים נפרדים כדי שנוכל לתת רתיעה מכנית אמיתית.
    const barrelAssembly = new THREE.Group();
    barrelAssembly.position.set(0, 0.82, 0.05);
    cannonGroup.add(barrelAssembly);

    // בסיס הקנים נשאר צר ורדוד כדי להישאר בתוך הכיפה גם בזמן רתיעה.
    const brl = [];
    brl.push({ geo: createRoundedBoxGeometry(0.96, 0.24, 0.60, 0.10, 0.045, 2), p: [0, 0.06, 0], c: 0x18232d });
    [-0.37, 0.37].forEach(x => {
        // קנים בדיוק כמו המקור: קנה, טבעת, לוע כהה ופתח שחור.
        brl.push({ geo: new THREE.CylinderGeometry(0.13, 0.15, 0.98, 18), p: [x, 0.61, 0], c: 0x3d4e5a });
        // צווארון אפור שיוצא מהכיפה: תחתית רחבה ששקועה בכיפה מכל הצדדים (הכיפה משופעת כאן), חלק עליון גלוי ושפה בהירה
        brl.push({ geo: new THREE.CylinderGeometry(0.175, 0.245, 0.30, 20), p: [x, 0.57, 0], c: 0x526572 });
        brl.push({ geo: new THREE.TorusGeometry(0.172, 0.026, 6, 20), p: [x, 0.72, 0], r: [Math.PI / 2, 0, 0], c: 0x7a8e9b });
        brl.push({ geo: new THREE.CylinderGeometry(0.17, 0.15, 0.12, 18), p: [x, 1.12, 0], c: 0x11191f });
        brl.push({ geo: new THREE.CylinderGeometry(0.095, 0.095, 0.01, 16), p: [x, 1.184, 0], c: 0x020507 });
    });
    const barrelMesh = new THREE.Mesh(turMerge(brl), turMetalMat.clone());   // חומר נפרד: לקנים יש שרטוטים, לפס הכיפה אין
    barrelMesh.castShadow = true;
    barrelAssembly.add(barrelMesh);

    // =========================================================
    // הגבהת גוף התותח ביחס לגלגלים
    // =========================================================
    // כל חלקי גוף התותח שנבנו עד לנקודה הזו מורמים, בעוד הגלגלים
    // והמתלים שנוצרים בהמשך נשארים נמוכים. כך מתקבל מבנה כמו ברפרנס:
    // גוף גבוה, מתלים גלויים מתחתיו וגלגלים בצדדים.
    const CANNON_BODY_LIFT = 0.90;
    cannonGroup.children.forEach(child => {
        child.position.y += CANNON_BODY_LIFT;
    });

    // =========================================================
    // תנועת מתלים: הגוף "צף" על המתלים, הגלגלים נשארים על הקרקע
    // =========================================================
    // כל חלקי הגוף (כולל הקנים) עוברים לקבוצה אחת שאפשר להוריד ולהטות מעט.
    // הגלגלים, הנאבות והחלק התחתון של המתלים נשארים במקום, והכריות והזרועות
    // נמתחות ומתכווצות בין הגוף לגלגלים, בלי לשנות את הצורה שלהם במנוחה.
    const BODY_PIVOT_Y = 1.0;
    const bodyRig = new THREE.Group();
    bodyRig.position.set(0, BODY_PIVOT_Y, 0);
    cannonGroup.add(bodyRig);
    cannonGroup.children.slice().forEach(child => {
        if (child === bodyRig) return;
        child.position.y -= BODY_PIVOT_Y;
        bodyRig.add(child);
    });
    // חלקי הגוף שנבנו בקוד (גוף, כיפה, טבעת) - מוחלפים במודל מ-Blender כשהוא נטען
    const classicCodeBodyParts = bodyRig.children.filter(c => c !== barrelAssembly);

    // כל המשתנים כאן נמדדים ביחידות של התותח (לפני CANNON_SCALE).
    const suspensionMotion = {
        dip: 0, dipV: 0,        // צלילה אנכית (חיובי = הגוף יורד)
        roll: 0, rollV: 0,      // הטיה לצדדים
        pitch: 0, pitchV: 0,    // הטיה קדימה/אחורה
        prevX: null, prevVx: 0,
        rest: true
    };
    const suspensionLinks = [];   // זרועות + בולמי קפיץ: { mesh, a, b, aSprung, bSprung, len0 }
    const suspensionSprings = []; // קבוצות coil-over שמתעדכנות עם תנועת הגוף
    const suspensionJoints = [];  // מפרקים שנעים עם הגוף: { mesh, rest }
    const suspensionOuterParts = []; // חלקים בצד הגלגל (לא זזים עם הגוף): { mesh, rest }

    const _susPivot = new THREE.Vector3(0, BODY_PIVOT_Y, 0);
    const _susA = new THREE.Vector3();
    const _susB = new THREE.Vector3();
    const _susDir = new THREE.Vector3();
    const _susUp = new THREE.Vector3(0, 1, 0);

    // מתנע דחיפה קצרה (למשל בירי או כשסלע פוגע): הגוף ינוע ויחזור בקפיצה רכה.
    function suspensionKick(dipKick, pitchKick) {
        suspensionMotion.dipV += dipKick;
        suspensionMotion.pitchV += pitchKick;
        suspensionMotion.rest = false;
    }

    // נקודה שנעה עם הגוף (או נשארת במקום אם היא על הגלגל).
    function susPoint(rest, sprung, out) {
        out.copy(rest);
        if (sprung) out.sub(_susPivot).applyMatrix4(bodyRig.matrix);
        return out;
    }

    function updateSuspensionMotion() {
        const S = suspensionMotion;

        const x = cannonGroup.position.x;
        let vx = S.prevX === null ? 0 : x - S.prevX;
        S.prevX = x;
        if (Math.abs(vx) > 1.2) vx = 0;
        const ax = vx - S.prevVx;
        S.prevVx = vx;

        S.dipV += Math.min(Math.abs(ax), 0.15) * 0.10;
        S.dipV += -S.dip * 0.12;
        S.dipV *= 0.82;
        S.dip = Math.max(-0.05, Math.min(0.11, S.dip + S.dipV));

        const rollTarget = Math.max(-0.05, Math.min(0.05, vx * 0.13));
        S.rollV += (rollTarget - S.roll) * 0.10;
        S.rollV *= 0.80;
        S.roll += S.rollV;

        S.pitchV += -S.pitch * 0.10;
        S.pitchV *= 0.84;
        S.pitch = Math.max(-0.04, Math.min(0.04, S.pitch + S.pitchV));

        const settled =
            Math.abs(S.dip) < 1e-4 && Math.abs(S.dipV) < 1e-4 &&
            Math.abs(S.roll) < 1e-4 && Math.abs(S.rollV) < 1e-4 &&
            Math.abs(S.pitch) < 1e-4 && Math.abs(S.pitchV) < 1e-4;

        if (settled) {
            if (S.rest) return;
            S.dip = S.dipV = S.roll = S.rollV = S.pitch = S.pitchV = 0;
            S.rest = true;
        } else {
            S.rest = false;
        }

        bodyRig.position.set(0, BODY_PIVOT_Y - S.dip, 0);
        bodyRig.rotation.set(S.pitch, 0, S.roll);
        bodyRig.updateMatrix();

        // זרועות: נמתחות בין נקודה בגוף לנקודה בגלגל.
        for (let i = 0; i < suspensionLinks.length; i++) {
            const L = suspensionLinks[i];
            susPoint(L.a, L.aSprung, _susA);
            susPoint(L.b, L.bSprung, _susB);
            _susDir.subVectors(_susB, _susA);
            const len = _susDir.length();
            L.mesh.position.addVectors(_susA, _susB).multiplyScalar(0.5);
            L.mesh.quaternion.setFromUnitVectors(_susUp, _susDir.multiplyScalar(1 / Math.max(len, 1e-6)));
            L.mesh.scale.y = len / L.len0;
        }

        // קפיצי coil-over: הקצה העליון נע עם הגוף, התחתון נשאר באזור הנאבה.
        for (let i = 0; i < suspensionSprings.length; i++) {
            const K = suspensionSprings[i];
            susPoint(K.a, K.aSprung, _susA);
            susPoint(K.b, K.bSprung, _susB);
            _susDir.subVectors(_susB, _susA);
            const len = _susDir.length();
            K.group.position.addVectors(_susA, _susB).multiplyScalar(0.5);
            K.group.quaternion.setFromUnitVectors(_susUp, _susDir.multiplyScalar(1 / Math.max(len, 1e-6)));
            K.group.scale.y = len / K.len0;
        }

        for (let i = 0; i < suspensionJoints.length; i++) {
            const J = suspensionJoints[i];
            susPoint(J.rest, true, J.mesh.position);
        }
    }

    // גלגלים - צמיגי שטח גדולים ושחורים עם דוגמת שיני אחיזה, צדדים מעוצבים וחישוק כרום עמוק.
    // כל הגלגלים ישרים ומתגלגלים יחד סביב ציר Z.
    // כדי לחסוך עומס, כל החלקים של גלגל אחד ממוזגים לכמה גיאומטריות בודדות (שמשותפות לארבעת הגלגלים).
    const cannonWheels = [];
    const classicCannonWheels = [];

    // ---- מידות הצמיג (אפשר לשחק איתן) ----
    const TIRE_MAJOR_R = 0.355;                       // רדיוס הטבעת של הצמיג
    const TIRE_MINOR_R = 0.19;                        // עובי הצמיג (חצי רוחב)
    const TIRE_OUTER_R = TIRE_MAJOR_R + TIRE_MINOR_R; // רדיוס חיצוני של הגומי (0.545)
    const TIRE_GROUND_DROP = 0.425;                   // כמה מרכז הגלגל גבוה מהקרקע
    const WHEEL_X = 1.74;                             // המרחק של הגלגלים מאמצע התותח
    const WHEEL_Y = TIRE_OUTER_R - TIRE_GROUND_DROP;  // גובה מרכז הגלגל: התחתית נשארת על הקרקע

    // X = רוחב, Y = גובה, Z = קדימה/אחורה.
    const wheelPositions = [
        [-WHEEL_X, WHEEL_Y,  0.72],
        [ WHEEL_X, WHEEL_Y,  0.72],
        [-WHEEL_X, WHEEL_Y, -0.72],
        [ WHEEL_X, WHEEL_Y, -0.72]
    ];

    // מפת סביבה קטנה (שמיים של שקיעה) בשביל ההשתקפות בכרום ובברק העדין של הגומי.
    // אם המכשיר לא תומך, נופלים לחומרים רגילים בלי לשבור את המשחק.
    function createWheelEnvMap() {
        try {
            const c = document.createElement('canvas');
            c.width = 256;
            c.height = 128;
            const g = c.getContext('2d');

            const sky = g.createLinearGradient(0, 0, 0, 128);
            sky.addColorStop(0.00, '#6f86b8');
            sky.addColorStop(0.38, '#ffd9a0');
            sky.addColorStop(0.50, '#ffb36b');
            sky.addColorStop(0.52, '#3a2a1c');
            sky.addColorStop(1.00, '#17110c');
            g.fillStyle = sky;
            g.fillRect(0, 0, 256, 128);

            // השמש (בכיוון אור השמש של הסצנה) + זוהר חם מאחור.
            [[217, 29, 52, 'rgba(255,238,205,0.85)'], [46, 56, 48, 'rgba(255,176,74,0.7)']].forEach(([x, y, r, col]) => {
                const glow = g.createRadialGradient(x, y, 0, x, y, r);
                glow.addColorStop(0, col);
                glow.addColorStop(1, 'rgba(255,170,80,0)');
                g.fillStyle = glow;
                g.fillRect(0, 0, 256, 128);
            });

            const tex = new THREE.CanvasTexture(c);
            tex.encoding = THREE.sRGBEncoding;
            const pmrem = new THREE.PMREMGenerator(renderer);
            const rt = pmrem.fromEquirectangular(tex);
            tex.dispose();
            pmrem.dispose();
            return rt.texture;
        } catch (err) {
            console.warn('Wheel env map unavailable, using fallback materials', err);
            return null;
        }
    }
    const wheelEnvMap = createWheelEnvMap();

    // ---- כלים קטנים לבניית הגלגל ----
    function smooth01(t) {
        t = Math.min(1, Math.max(0, t));
        return t * t * (3 - 2 * t);
    }

    // קופסה שהצד העליון שלה צר יותר (שיפוע), כדי שהקצוות יתפסו אור ויראו תלת-ממדיים.
    // axis: 'y' / 'z' / '-z' = לאיזה כיוון הקופסה מצטמצמת.
    function taperedBox(sx, sy, sz, axis, k) {
        const g = new THREE.BoxGeometry(sx, sy, sz);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
            if (axis === 'y' && y > 0) { p.setX(i, x * k); p.setZ(i, z * k); }
            else if (axis === 'z' && z > 0) { p.setX(i, x * k); p.setY(i, y * k); }
            else if (axis === '-z' && z < 0) { p.setX(i, x * k); p.setY(i, y * k); }
        }
        g.computeVertexNormals();
        return g;
    }

    function partMatrix(x, y, z, rx = 0, ry = 0, rz = 0) {
        return new THREE.Matrix4().compose(
            new THREE.Vector3(x, y, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
            new THREE.Vector3(1, 1, 1)
        );
    }

    // ממזג הרבה חלקים לגיאומטריה אחת. אם לחלקים יש צבע - נשמר צבע לכל קודקוד
    // (אפשר גם פונקציית shade שמכהה/מבהירה לפי מיקום, כמו צל קטן ליד החישוק).
    function mergeWheelParts(parts) {
        const pos = [], nor = [], col = [];
        const tmp = new THREE.Color();
        parts.forEach(part => {
            const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
            g.applyMatrix4(part.m);
            const p = g.attributes.position.array;
            const n = g.attributes.normal.array;
            for (let i = 0; i < p.length; i++) {
                pos.push(p[i]);
                nor.push(n[i]);
            }
            if (part.color) {
                for (let i = 0; i < p.length; i += 3) {
                    const f = part.shade ? part.shade(p[i], p[i + 1], p[i + 2]) : 1;
                    tmp.copy(part.color).multiplyScalar(f);
                    col.push(tmp.r, tmp.g, tmp.b);
                }
            }
            g.dispose();
        });
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        if (col.length) out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        return out;
    }

    // ---- הגומי: שחור עמוק עם ברק עדין ----
    // בגרסת Three.js הזו צבעים נכנסים לתאורה בלי gamma, ולכן ערכים כהים מאוד נחוצים כדי שייראה שחור
    // (ערכים בהירים יותר נראו חומים תחת אור השקיעה החם). הגוון הכחלחל מבטל את החום של השמש.
    const COLOR_TIRE = new THREE.Color(0x030304);
    const COLOR_LUG = new THREE.Color(0x09090b);

    const LUG_N = 14;
    const LUG_STEP = (Math.PI * 2) / LUG_N;
    const centerLugGeo = taperedBox(0.17, 0.19, 0.17, 'y', 0.72);      // x משיכה, y רדיאלי, z רוחב
    const shoulderLugGeo = taperedBox(0.15, 0.20, 0.125, 'y', 0.70);
    const sideBlockGeoPos = taperedBox(0.075, 0.10, 0.04, 'z', 0.75);
    const sideBlockGeoNeg = taperedBox(0.075, 0.10, 0.04, '-z', 0.75);

    const rubberParts = [];

    // גוף הצמיג (כהה יותר ליד החישוק, כאילו יש צל).
    rubberParts.push({
        geo: new THREE.TorusGeometry(TIRE_MAJOR_R, TIRE_MINOR_R, 20, 44),
        m: partMatrix(0, 0, 0),
        color: COLOR_TIRE,
        shade: (x, y) => 0.6 + 0.9 * smooth01((Math.hypot(x, y) - 0.17) / 0.38)
    });

    for (let i = 0; i < LUG_N; i++) {
        const a = i * LUG_STEP;
        const a2 = (i + 0.5) * LUG_STEP;

        // שן אחיזה מרכזית גבוהה.
        rubberParts.push({
            geo: centerLugGeo,
            m: partMatrix(Math.cos(a) * 0.57, Math.sin(a) * 0.57, 0, 0, 0, a - Math.PI / 2),
            color: COLOR_LUG
        });

        [-1, 1].forEach(side => {
            // שיני כתף משני הצדדים, מוסטות בחצי צעד - נותן דוגמת "זיגזג" של צמיג שטח אמיתי.
            rubberParts.push({
                geo: shoulderLugGeo,
                m: partMatrix(Math.cos(a2) * 0.525, Math.sin(a2) * 0.525, side * 0.125, 0, 0, a2 - Math.PI / 2),
                color: COLOR_LUG
            });

            // בלוקים מורמים על דופן הצמיג (מה שרואים מהמצלמה).
            rubberParts.push({
                geo: side > 0 ? sideBlockGeoPos : sideBlockGeoNeg,
                m: partMatrix(Math.cos(a) * 0.47, Math.sin(a) * 0.47, side * 0.15, 0, 0, a - Math.PI / 2),
                color: COLOR_LUG
            });
        });
    }

    // טבעת הגנה מורמת סביב החישוק, בכל צד.
    [-1, 1].forEach(side => {
        rubberParts.push({
            geo: new THREE.TorusGeometry(0.335, 0.022, 4, 28),
            m: partMatrix(0, 0, side * 0.183),
            color: COLOR_LUG
        });
    });

    // ---- החישוק: כרום + צלחת כהה-מתכתית עמוקה ----
    const chromeParts = [];
    const dishParts = [];
    const spokeGeoPos = taperedBox(0.25, 0.085, 0.045, 'z', 0.7);
    const spokeGeoNeg = taperedBox(0.25, 0.085, 0.045, '-z', 0.7);
    const lipGeo = new THREE.TorusGeometry(0.29, 0.032, 5, 28);
    const nutGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.05, 6);
    const domeGeo = new THREE.SphereGeometry(0.09, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    const capBaseGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.03, 20);
    const dishOuterGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.04, 24);
    const dishInnerGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.04, 28);

    [-1, 1].forEach(side => {
        // טבעת כרום עבה בקצה החישוק.
        dishParts.push({ geo: lipGeo, m: partMatrix(0, 0, side * 0.19) });  // כהה: טבעת דקה בהירה גרמה להבהובים

        // 5 חישורים עם שיפוע בקצוות + 5 אומי גלגל בין החישורים.
        for (let i = 0; i < 5; i++) {
            const b = (i / 5) * Math.PI * 2 + Math.PI / 2;
            chromeParts.push({
                geo: side > 0 ? spokeGeoPos : spokeGeoNeg,
                m: partMatrix(Math.cos(b) * 0.165, Math.sin(b) * 0.165, side * 0.178, 0, 0, b)
            });
            const nb = b + Math.PI / 5;
            chromeParts.push({
                geo: nutGeo,
                m: partMatrix(Math.cos(nb) * 0.115, Math.sin(nb) * 0.115, side * 0.185, Math.PI / 2, 0, 0)
            });
        }

        // מכסה מרכזי: בסיס + כיפה.
        chromeParts.push({ geo: capBaseGeo, m: partMatrix(0, 0, side * 0.18, Math.PI / 2, 0, 0) });
        chromeParts.push({ geo: domeGeo, m: partMatrix(0, 0, side * 0.185, side * Math.PI / 2, 0, 0) });

        // צלחת עמוקה בשני מדרגות מאחורי החישורים.
        dishParts.push({ geo: dishOuterGeo, m: partMatrix(0, 0, side * 0.15, Math.PI / 2, 0, 0) });
        dishParts.push({ geo: dishInnerGeo, m: partMatrix(0, 0, side * 0.165, Math.PI / 2, 0, 0) });
    });

    const wheelRubberGeo = mergeWheelParts(rubberParts);
    const wheelChromeGeo = mergeWheelParts(chromeParts);
    const wheelDishGeo = mergeWheelParts(dishParts);
    // נפח צמיג דומה לנובה: הגומי (כולל שיני האחיזה) מורחב לרוחב ב-45%, והחישוק מורחב מעט כדי להישאר גלוי.
    // זה שינוי חד-פעמי בגיאומטריה המשותפת - אפס עלות בזמן ריצה, הרדיוס החיצוני (מגע עם הקרקע) לא משתנה.
    const CLASSIC_TIRE_PUFF = 1.7, CLASSIC_RIM_R = 0.88;   // צמיג רחב ונפוח + חישוק קטן יותר שיושב עמוק בתוכו
    wheelRubberGeo.scale(1, 1, CLASSIC_TIRE_PUFF);
    wheelChromeGeo.scale(CLASSIC_RIM_R, CLASSIC_RIM_R, 1.3);
    wheelDishGeo.scale(CLASSIC_RIM_R, CLASSIC_RIM_R, 1.3);

    // ---- חומרים ----

    const chromeMat = new THREE.MeshStandardMaterial({
        color: 0x969ea4,
        roughness: 0.55,
        metalness: 0.80,
        envMap: wheelEnvMap,
        envMapIntensity: 0.55
    });

    const gunmetalMat = new THREE.MeshStandardMaterial({
        color: 0x2a3036,
        roughness: 0.50,
        metalness: 0.9,
        envMap: wheelEnvMap,
        envMapIntensity: 0.8
    });

    if (!wheelEnvMap) {
        chromeMat.metalness = 0.55;
        chromeMat.roughness = 0.22;
        chromeMat.emissive.setHex(0x2a2e31);
        gunmetalMat.metalness = 0.5;
        gunmetalMat.color.setHex(0x1a1f23);
    }

    const rubberTireMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.82, metalness: 0.0 });
    const hubDarkMat = new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.5, metalness: 0.5 });
    const rubberTreadMat = new THREE.MeshStandardMaterial({ color: 0x090908, roughness: 0.85, metalness: 0.0 });
    // צמיג הקלאסי: גומי אפור-כהה מאובק (כמו בתמונת ההמחשה) במקום חום
    const classicTireMat = rubberTireMat.clone(); classicTireMat.color.setHex(0xaab8cc);
    const classicTreadMat = rubberTreadMat.clone(); classicTreadMat.color.setHex(0x23272c); classicTreadMat.roughness = 0.9;
    const TREAD_N = 18;            // פקעות בכל שורה
    const TREAD_ROWS = [-0.20, 0.0, 0.20];   // שלוש שורות לרוחב הצמיג, מתחלפות
    const tireTorusGeo = new THREE.TorusGeometry(TIRE_MAJOR_R, TIRE_MINOR_R, 16, 44);
    {
        const pos = tireTorusGeo.attributes.position;
        const col = new Float32Array(pos.count * 3);
        const TREAD_BLOCKS = 26;
        for (let ci = 0; ci < pos.count; ci++) {
            let px = pos.getX(ci), py = pos.getY(ci);
            let pz = pos.getZ(ci);
            {   // חתך סופר-אליפסה: צמיג מנופח ובעל נפח (כתפיים מלאות, כתר רחב ושטוח יותר)
                const r0 = Math.hypot(px, py);
                const c0 = (r0 - TIRE_MAJOR_R) / TIRE_MINOR_R, s0 = pz / TIRE_MINOR_R;
                const kk = 1 / Math.pow(Math.pow(Math.abs(c0), 2.5) + Math.pow(Math.abs(s0), 2.5), 0.4);
                const r1 = TIRE_MAJOR_R + TIRE_MINOR_R * c0 * kk;
                px *= r1 / r0; py *= r1 / r0; pz = TIRE_MINOR_R * s0 * kk;
            }
            const ringR = Math.hypot(px, py);
            const cosT = (ringR - TIRE_MAJOR_R) / TIRE_MINOR_R;                 // 1 = כתר (חיצוני), -1 = פנים
            const crown = Math.min(Math.max((cosT + 0.15) / 1.15, 0), 1);
            const side = Math.abs(pz) / TIRE_MINOR_R;                             // 1 = דופן
            let shade = Math.max(0.38 + 0.70 * Math.pow(crown, 0.9) - 0.10 * side, 0.20);
            shade += 0.55 * Math.exp(-Math.pow((cosT - 0.05) / 0.30, 2));                       // הכתף המעוגלת תופסת אור
            if (cosT < -0.40) shade *= 0.50 + 0.50 * Math.min(Math.max((cosT + 1.0) / 0.6, 0), 1);   // כהה ושקוע ליד החישוק

            // אזור הדוגמה: רק על הכתר. בלוקים מתחלפים בין שורת מרכז לשורות הצד
            const treadMask = Math.min(Math.max((cosT - 0.15) / 0.5, 0), 1);
            const ang = Math.atan2(py, px);
            const rowOff = side > 0.45 ? 0 : 0.5;
            const wv = 0.5 + 0.5 * Math.sin(((ang / (Math.PI * 2)) * TREAD_BLOCKS + rowOff) * Math.PI * 2);
            shade *= 1 + treadMask * 0.30 * (wv - 0.5) * 2;

            // בליטה נמוכה ובלתי אחידה בצללית (לא גלגל שיניים)
            const irregular = 0.75 + 0.25 * Math.sin(ang * 7.0 + 1.3);
            const k = 1 + treadMask * 0.020 * wv * irregular;
            pos.setXYZ(ci, px * k, py * k, pz);

            const jit = 0.86 + 0.28 * (0.5 + 0.5 * Math.sin(ci * 12.9898 + (ci % 7) * 4.1414));   // כתמי אבק עדינים
            col[ci * 3] = 0.030 * shade * jit; col[ci * 3 + 1] = 0.028 * shade * jit; col[ci * 3 + 2] = 0.027 * shade * jit;
        }
        pos.needsUpdate = true;
        tireTorusGeo.computeVertexNormals();
        tireTorusGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    const treadGeo = taperedBox(0.22, 0.14, 0.17, 'y', 0.78);   // שן אחיזה בולטת (בלוק מחורץ)
    // בונה גומי חלק ונפוח עם שיני אחיזה נמוכות. W = יחס הרוחב של הצמיג.
    function addRubberTire(smoothTire, W, tireMat = rubberTireMat, treadMat = rubberTreadMat) {
        const smoothTorus = new THREE.Mesh(tireTorusGeo, tireMat);
        smoothTorus.scale.z = W;
        smoothTorus.castShadow = true;
        smoothTorus.receiveShadow = true;
        smoothTire.add(smoothTorus);
        const TIRE_W = W;
        const treadMesh = new THREE.InstancedMesh(treadGeo, treadMat, TREAD_N * TREAD_ROWS.length);
        const treadDummy = new THREE.Object3D();
        treadDummy.rotation.order = 'ZXY';
        let treadIdx = 0;
        TREAD_ROWS.forEach((rz, ri) => {
            // רדיוס פני הצמיג בגובה הזה לרוחב, ונטיית הפני (שיני הכתף נוטות החוצה ועוטפות את הכתף)
            const sN = Math.min(Math.abs(rz) / (TIRE_W * TIRE_MINOR_R), 0.97);
            const cN = Math.pow(1 - Math.pow(sN, 2.5), 0.4);
            const surfR = TIRE_MAJOR_R + TIRE_MINOR_R * cN;
            const tilt = Math.atan(Math.pow(sN / Math.max(cN, 0.05), 1.5) / TIRE_W) * Math.sign(rz);
            for (let ti = 0; ti < TREAD_N; ti++) {
                const ta = (ti + (ri % 2 ? 0.5 : 0)) * (Math.PI * 2 / TREAD_N);
                treadDummy.position.set(Math.cos(ta) * (surfR + 0.012), Math.sin(ta) * (surfR + 0.012), rz);
                treadDummy.rotation.set(tilt, 0, ta - Math.PI / 2);
                treadDummy.updateMatrix();
                treadMesh.setMatrixAt(treadIdx++, treadDummy.matrix);
            }
        });
        treadMesh.castShadow = true;
        treadMesh.frustumCulled = false;
        smoothTire.add(treadMesh);
        // בלוקים מורמים על שתי דפנות הצמיג (מה שרואים מהמצלמה)
        {
            const sideGeoP = taperedBox(0.12, 0.13, 0.06, 'z', 0.72), sideGeoN = taperedBox(0.12, 0.13, 0.06, '-z', 0.72);
            const Rb = 0.44;
            const cb = (Rb - TIRE_MAJOR_R) / TIRE_MINOR_R;
            const zFace = Math.pow(1 - Math.pow(Math.abs(cb), 2.5), 0.4) * TIRE_MINOR_R * TIRE_W;
            [1, -1].forEach(hs => {
                const sideMesh = new THREE.InstancedMesh(hs > 0 ? sideGeoP : sideGeoN, treadMat, TREAD_N);
                const sd = new THREE.Object3D();
                for (let bi = 0; bi < TREAD_N; bi++) {
                    const ba = (bi + 0.25) * (Math.PI * 2 / TREAD_N);
                    sd.position.set(Math.cos(ba) * Rb, Math.sin(ba) * Rb, hs * (zFace - 0.012));
                    sd.rotation.set(0, 0, ba - Math.PI / 2);
                    sd.updateMatrix();
                    sideMesh.setMatrixAt(bi, sd.matrix);
                }
                sideMesh.castShadow = true;
                sideMesh.frustumCulled = false;
                smoothTire.add(sideMesh);
            });
        }
    }

    const wheelOuter_smooth = [];

    wheelPositions.forEach(pos => {
        // wheelOuter = מיקום הגלגל. wheel = הציר שמסתובב.
        const wheelOuter = new THREE.Group();
        wheelOuter.position.set(pos[0], pos[1], pos[2]);

        const wheel = new THREE.Group();
        wheelOuter.add(wheel);

        // צמיג קלאסי: גומי חלק ונפוח עם שיני אחיזה קטנות
        const tireMesh = new THREE.Group();
        addRubberTire(tireMesh, CLASSIC_TIRE_PUFF, classicTireMat, classicTreadMat);
        wheel.add(tireMesh);


        const rimMesh = new THREE.Mesh(wheelChromeGeo, chromeMat);
        wheel.add(rimMesh);

        const dishMesh = new THREE.Mesh(wheelDishGeo, gunmetalMat);
        dishMesh.receiveShadow = true;
        wheel.add(dishMesh);
        wheelOuter_smooth.push({ tire: tireMesh, extra: [rimMesh, dishMesh] });

        // אין היגוי מלאכותי: התותח נע ימינה/שמאלה, ולכן כל ארבעת הגלגלים
        // מתגלגלים יחד סביב ציר Z. זה מונע סיבוב עקום בזמן שינוי כיוון.
        wheelOuter.userData.spinGroup = wheel;
        wheelOuter.userData.lastX = wheelOuter.position.x;

        cannonGroup.add(wheelOuter);
        cannonWheels.push(wheelOuter);
        classicCannonWheels.push(wheelOuter);
    });

    // =========================================================
    // מתלה חדש בסגנון התמונה שבחרת:
    // Coil-over שחור + Double Wishbone מתכתי פתוח.
    // אין כריות אוויר, ולכן אין יותר חדירה של מפוח לתוך גוף התותח או הצמיג.
    const suspensionRubberMat = new THREE.MeshStandardMaterial({
        color: 0x111315,
        roughness: 0.76,
        metalness: 0.06
    });

    const suspensionMetalMat = new THREE.MeshPhysicalMaterial({
        color: 0xb8bec1,
        roughness: 0.46,
        metalness: 0.75,
        clearcoat: 0.04,
        clearcoatRoughness: 0.55
    });

    const suspensionDarkMetalMat = new THREE.MeshStandardMaterial({
        color: 0x242a2d,
        roughness: 0.46,
        metalness: 0.75
    });

    function addSuspensionCylinderBetween(a, b, radius, material, segments = 14, aSprung = false, bSprung = false) {
        const start = a.clone();
        const end = b.clone();
        const direction = new THREE.Vector3().subVectors(end, start);
        const length = direction.length();
        const mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(radius, radius, length, segments),
            material
        );
        mesh.position.copy(start).add(end).multiplyScalar(0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        cannonGroup.add(mesh);
        suspensionLinks.push({ mesh, a: start, b: end, aSprung, bSprung, len0: Math.max(length, 1e-6) });
        return mesh;
    }

    function addSuspensionArmBetween(a, b, width, depth, material, aSprung = false, bSprung = false) {
        const start = a.clone();
        const end = b.clone();
        const direction = new THREE.Vector3().subVectors(end, start);
        const length = direction.length();
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(width, length, depth),
            material
        );
        mesh.position.copy(start).add(end).multiplyScalar(0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        cannonGroup.add(mesh);
        suspensionLinks.push({ mesh, a: start, b: end, aSprung, bSprung, len0: Math.max(length, 1e-6), arm: { width, depth } });
        return mesh;
    }

    function addSuspensionJoint(position, radius = 0.105, sprung = false) {
        const joint = new THREE.Mesh(
            new THREE.SphereGeometry(radius, 10, 6),
            suspensionDarkMetalMat
        );
        joint.position.copy(position);
        joint.castShadow = true;
        joint.receiveShadow = true;
        cannonGroup.add(joint);
        if (sprung) suspensionJoints.push({ mesh: joint, rest: position.clone() });
        else if (Math.abs(position.x) > 1.2) suspensionOuterParts.push({ mesh: joint, rest: position.clone() });
        return joint;
    }

    function addBolt(position, radius = 0.055, sprung = false) {
        const bolt = new THREE.Mesh(
            new THREE.CylinderGeometry(radius, radius, 0.065, 8),
            suspensionMetalMat
        );
        bolt.rotation.x = Math.PI / 2;
        bolt.position.copy(position);
        bolt.castShadow = true;
        bolt.receiveShadow = true;
        cannonGroup.add(bolt);
        if (sprung) suspensionJoints.push({ mesh: bolt, rest: position.clone() });
        else if (Math.abs(position.x) > 1.2) suspensionOuterParts.push({ mesh: bolt, rest: position.clone() });
        return bolt;
    }

    function addCoilOver(side, z) {
        const hub = new THREE.Vector3(side * WHEEL_X, WHEEL_Y, z);

        // מיקום פנימי ובטוח: הקפיץ נמצא בין הגוף לגלגל, אך לא בתוך הצמיג.
        const springX = side * 1.17;
        const springTop = new THREE.Vector3(springX, 1.03, z);
        const springBottom = new THREE.Vector3(side * 1.28, WHEEL_Y + 0.16, z);
        const direction = new THREE.Vector3().subVectors(springBottom, springTop);
        const length = direction.length();

        const group = new THREE.Group();
        group.position.copy(springTop).add(springBottom).multiplyScalar(0.5);
        group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
        group.castShadow = true;
        cannonGroup.add(group);

        // בולם מרכזי שחור.
        const damper = new THREE.Mesh(
            new THREE.CylinderGeometry(0.052, 0.052, length, 12),
            suspensionDarkMetalMat
        );
        damper.castShadow = true;
        damper.receiveShadow = true;
        group.add(damper);

        // קפיץ סלילי רחב — 8 טבעות ברורות במקום כרית אוויר.
        const coilYs = [-0.33, -0.235, -0.14, -0.045, 0.05, 0.145, 0.24, 0.335];
        coilYs.forEach((y, i) => {
            const coil = new THREE.Mesh(
                new THREE.TorusGeometry(0.115 + (i % 2 ? 0.008 : 0), 0.027, 4, 14),
                suspensionRubberMat
            );
            coil.rotation.x = Math.PI / 2;
            coil.position.y = y;
            coil.castShadow = true;
            coil.receiveShadow = true;
            group.add(coil);
        });

        suspensionSprings.push({ group, a: springTop, b: springBottom, aSprung: true, bSprung: false, len0: Math.max(length, 1e-6) });

        // תושבות מתכת לקפיץ.
        addSuspensionCylinderBetween(
            new THREE.Vector3(side * 0.98, 1.02, z),
            springTop,
            0.070,
            suspensionMetalMat,
            12,
            true,
            true
        );
        addSuspensionCylinderBetween(
            springBottom,
            new THREE.Vector3(side * 1.31, WHEEL_Y + 0.16, z),
            0.060,
            suspensionMetalMat,
            12,
            false,
            false
        );

        // נאבה/תושבת מרכזית.
        const hubMount = new THREE.Mesh(
            new THREE.CylinderGeometry(0.13, 0.13, 0.22, 16),
            suspensionDarkMetalMat
        );
        hubMount.rotation.x = Math.PI / 2;
        hubMount.position.copy(hub);
        hubMount.castShadow = true;
        hubMount.receiveShadow = true;
        cannonGroup.add(hubMount);
        suspensionOuterParts.push({ mesh: hubMount, rest: hub.clone() });
    }

    // מסגרת מרכזית חדשה מתחת לגוף — ממלאת את החלל בין שני צדדי המתלה
    // ונותנת חיבור מכני ברור במקום שהשלדה נראתה "מרחפת".
    function addCentralSuspensionFrame() {
        const frameDark = suspensionDarkMetalMat;
        const frameMetal = suspensionMetalMat;

        // קורת רוחב ראשית מתחת לגוף.
        const mainBeam = new THREE.Mesh(
            new THREE.BoxGeometry(1.72, 0.20, 0.28),
            frameDark
        );
        mainBeam.position.set(0, 0.38, 0);
        mainBeam.castShadow = true;
        mainBeam.receiveShadow = true;
        cannonGroup.add(mainBeam);

        // פלטת חיזוק קדמית — זו החלקה הבולטת שרואים בין שני הגלגלים.
        const frontPlate = new THREE.Mesh(
            new THREE.BoxGeometry(1.48, 0.34, 0.10),
            frameMetal
        );
        frontPlate.position.set(0, 0.49, 0.18);
        frontPlate.castShadow = true;
        frontPlate.receiveShadow = true;
        cannonGroup.add(frontPlate);

        // קורת תחתית ליצירת מסגרת סגורה וברורה.
        const lowerBeam = new THREE.Mesh(
            new THREE.BoxGeometry(1.30, 0.12, 0.24),
            frameDark
        );
        lowerBeam.position.set(0, 0.24, 0.02);
        lowerBeam.castShadow = true;
        lowerBeam.receiveShadow = true;
        cannonGroup.add(lowerBeam);

        // שתי תושבות צד שמתחברות לאזור ה-inner pivots.
        [-1, 1].forEach(side => {
            const upperMount = new THREE.Mesh(
                new THREE.BoxGeometry(0.18, 0.38, 0.30),
                frameDark
            );
            upperMount.position.set(side * 0.70, 0.52, 0);
            upperMount.castShadow = true;
            upperMount.receiveShadow = true;
            cannonGroup.add(upperMount);

            const lowerMount = new THREE.Mesh(
                new THREE.BoxGeometry(0.16, 0.28, 0.28),
                frameMetal
            );
            lowerMount.position.set(side * 0.61, 0.30, 0.12);
            lowerMount.castShadow = true;
            lowerMount.receiveShadow = true;
            cannonGroup.add(lowerMount);

            // חיזוק אלכסוני — יוצר את צורת ה-V/טרפז של התמונה.
            addSuspensionArmBetween(
                new THREE.Vector3(side * 0.50, 0.27, 0.16),
                new THREE.Vector3(side * 0.76, 0.58, 0.16),
                0.105,
                0.095,
                frameMetal,
                false,
                false
            );

            // חיזוק אלכסוני נוסף בחלק האחורי.
            addSuspensionArmBetween(
                new THREE.Vector3(side * 0.53, 0.43, -0.12),
                new THREE.Vector3(side * 0.76, 0.69, -0.12),
                0.085,
                0.085,
                frameDark,
                false,
                false
            );

            // ברגים גדולים על המסגרת.
            addSuspensionJoint(new THREE.Vector3(side * 0.70, 0.58, 0.20), 0.085);
            addBolt(new THREE.Vector3(side * 0.70, 0.58, 0.255), 0.040);
            addSuspensionJoint(new THREE.Vector3(side * 0.50, 0.27, 0.20), 0.075);
            addBolt(new THREE.Vector3(side * 0.50, 0.27, 0.255), 0.036);
        });

        // ארבעה ברגי חזית שמדגישים שהקורה מחוברת לשלדה.
        [-0.58, 0.58].forEach(x => {
            [0.32, 0.54].forEach(y => {
                addSuspensionJoint(new THREE.Vector3(x, y, 0.235), 0.060);
                addBolt(new THREE.Vector3(x, y, 0.275), 0.028);
            });
        });
    }

    function addReferenceCoiloverSuspension(side, z) {
        const outerX = side * (WHEEL_X - 0.44);   // הזרועות נעצרות מחוץ לצמיג הרחב

        // נקודות inner-pivot בגוף: שתי זרועות לכל A-arm, כמו ברפרנס.
        const lowerInnerFront = new THREE.Vector3(side * 0.70, 0.40, z - 0.20);
        const lowerInnerRear  = new THREE.Vector3(side * 0.70, 0.40, z + 0.20);
        const lowerOuterFront = new THREE.Vector3(outerX, WHEEL_Y + 0.02, z - 0.12);
        const lowerOuterRear  = new THREE.Vector3(outerX, WHEEL_Y + 0.02, z + 0.12);

        addSuspensionArmBetween(lowerInnerFront, lowerOuterFront, 0.135, 0.105, suspensionMetalMat, true, false);
        addSuspensionArmBetween(lowerInnerRear, lowerOuterRear, 0.135, 0.105, suspensionMetalMat, true, false);

        const upperInnerFront = new THREE.Vector3(side * 0.83, 0.82, z - 0.18);
        const upperInnerRear  = new THREE.Vector3(side * 0.83, 0.82, z + 0.18);
        const upperOuterFront = new THREE.Vector3(outerX, WHEEL_Y + 0.27, z - 0.105);
        const upperOuterRear  = new THREE.Vector3(outerX, WHEEL_Y + 0.27, z + 0.105);

        addSuspensionArmBetween(upperInnerFront, upperOuterFront, 0.115, 0.095, suspensionMetalMat, true, false);
        addSuspensionArmBetween(upperInnerRear, upperOuterRear, 0.115, 0.095, suspensionMetalMat, true, false);

        // מפרקי inner/outer גדולים.
        addSuspensionJoint(lowerOuterFront, 0.105);
        addSuspensionJoint(lowerOuterRear, 0.105);
        addSuspensionJoint(upperOuterFront, 0.092);
        addSuspensionJoint(upperOuterRear, 0.092);
        addSuspensionJoint(lowerInnerFront, 0.090, true);
        addSuspensionJoint(lowerInnerRear, 0.090, true);
        addSuspensionJoint(upperInnerFront, 0.080, true);
        addSuspensionJoint(upperInnerRear, 0.080, true);

        addBolt(lowerOuterFront, 0.045);
        addBolt(lowerOuterRear, 0.045);
        addBolt(upperOuterFront, 0.040);
        addBolt(upperOuterRear, 0.040);

        // חיבור קצר מהשלדה לכיוון ה-inner pivots כדי לתת מראה של מסגרת אמיתית.
        addSuspensionCylinderBetween(
            new THREE.Vector3(side * 0.48, 0.46, z),
            new THREE.Vector3(side * 0.70, 0.40, z),
            0.080,
            suspensionDarkMetalMat,
            12,
            true,
            true
        );
        addSuspensionCylinderBetween(
            new THREE.Vector3(side * 0.60, 0.90, z),
            new THREE.Vector3(side * 0.83, 0.82, z),
            0.070,
            suspensionDarkMetalMat,
            12,
            true,
            true
        );

        // ציר קצר + מפרק עמוד שמחברים את הזרועות לנאבה של הגלגל בלי לחדור לצמיג.
        addSuspensionCylinderBetween(
            new THREE.Vector3(outerX, WHEEL_Y, z),
            new THREE.Vector3(side * WHEEL_X, WHEEL_Y, z),
            0.075,
            suspensionDarkMetalMat,
            12,
            false,
            false
        );
        addSuspensionCylinderBetween(
            new THREE.Vector3(outerX, WHEEL_Y - 0.05, z),
            new THREE.Vector3(outerX, WHEEL_Y + 0.30, z),
            0.070,
            suspensionDarkMetalMat,
            12,
            false,
            false
        );

        addCoilOver(side, z);
    }

    // מסגרת מרכזית מתחת לגוף — מחברת ויזואלית את שני צדדי המתלה.
    const _centralFrameStart = cannonGroup.children.length;
    addCentralSuspensionFrame();
    const centralFrameParts = cannonGroup.children.slice(_centralFrameStart);

    // ארבע יחידות מתלה — עכשיו Coil-over + Double Wishbone, ללא כריות אוויר.
    [-1, 1].forEach(side => {
        [0.72, -0.72].forEach(z => addReferenceCoiloverSuspension(side, z));
    });

    // ==========================================
    // בחירת תותח: קלאסי, טנק, מרחף
    // ==========================================
    const ARMORED_CANNON_PRICE = 250;
    const HOVER_CANNON_PRICE = 500;
    // מי שקנה בעבר את התותח שהוחלף מקבל את התותח המשוריין (שומר את הרכישה)
    ['bb3d_cannon_mk2_owned', 'bb3d_cannon_tank_owned'].forEach(k => { if (localStorage.getItem(k) === '1') localStorage.setItem('bb3d_cannon_armored_owned', '1'); localStorage.removeItem(k); });
    let armoredCannonOwned = localStorage.getItem('bb3d_cannon_armored_owned') === '1';
    let hoverCannonOwned = localStorage.getItem('bb3d_cannon_hover_owned') === '1';
    let activeCannon = localStorage.getItem('bb3d_active_cannon') || 'classic';
    if (activeCannon === 'mk2' || activeCannon === 'tank') activeCannon = 'armored';

    // מפת השתקפות רכה (שמיים קרירים למעלה, קרקע כהה למטה, נקודת שמש חמה) לחומרי המתכת
    function createStudioEnvMap() {
        try {
            const c = document.createElement('canvas');
            c.width = 256;
            c.height = 128;
            const g = c.getContext('2d');
            const grad = g.createLinearGradient(0, 0, 0, 128);
            grad.addColorStop(0.00, '#9fb0c8');
            grad.addColorStop(0.35, '#c4ccd8');
            grad.addColorStop(0.50, '#6b7480');
            grad.addColorStop(0.52, '#262a30');
            grad.addColorStop(1.00, '#101215');
            g.fillStyle = grad;
            g.fillRect(0, 0, 256, 128);
            const glow = g.createRadialGradient(217, 34, 0, 217, 34, 26);
            glow.addColorStop(0, 'rgba(255,236,200,0.9)');
            glow.addColorStop(1, 'rgba(255,236,200,0)');
            g.fillStyle = glow;
            g.fillRect(0, 0, 256, 128);
            const tex = new THREE.CanvasTexture(c);
            tex.encoding = THREE.sRGBEncoding;
            const pmrem = new THREE.PMREMGenerator(renderer);
            const rt = pmrem.fromEquirectangular(tex);
            tex.dispose();
            pmrem.dispose();
            return rt.texture;
        } catch (err) {
            console.warn('env map unavailable', err);
            return null;
        }
    }
    const studioEnv = createStudioEnvMap();

    const classicBodyParts = bodyRig.children.slice();

    // כתמי צל רכים על הקרקע (רק במפת טפט): אחד לתותח הקלאסי ואחד לטנק
    {
        const gc = document.createElement('canvas');
        gc.width = gc.height = 128;
        const gx = gc.getContext('2d');
        const gr = gx.createRadialGradient(64, 64, 6, 64, 64, 62);
        gr.addColorStop(0, 'rgba(0,0,0,0.60)');
        gr.addColorStop(0.55, 'rgba(0,0,0,0.30)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        gx.fillStyle = gr;
        gx.fillRect(0, 0, 128, 128);
        const gtex = new THREE.CanvasTexture(gc);
        const blobMat = new THREE.MeshBasicMaterial({ map: gtex, transparent: true, depthWrite: false, fog: false });
        const mkBlob = (sx, sz) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(10.5 * sx, 6.6 * sz), blobMat);
            m.rotation.x = -Math.PI / 2;
            m.position.set(0, WHEEL_Y - TIRE_OUTER_R + 0.03, 0.05);
            m.renderOrder = 1;
            m.visible = false;
            cannonGroup.add(m);
            return m;
        };
        classicBlobRef = mkBlob(0.82, 0.82);
        updateWallpaperBlob();
    }


    // ==========================================================
    // התותח המרחף (HOVER): קל במיוחד לרינדור.
    // כל הגוף ממוזג ל-3 רשתות בלבד (לפי חומר) + רשת אחת לקנים + כתם אור על הקרקע.
    // בלי גלגלים, בלי השעיה, בלי צללים אמיתיים ובלי אורות חדשים.
    // האנימציה היא חישוב סינוס אחד לכל פריים, בלי יצירת אובייקטים חדשים.
    // ==========================================================
    const HV_CLEARANCE = 0.72;                        // כמה הגוף מרחף מעל הקרקע
    const HV_BASE_Y = -TIRE_GROUND_DROP + HV_CLEARANCE;
    const HV_MUZZLE_Y = 2.48;                         // גובה פתח הקנה מעל בסיס הגוף
    const HV_BARREL_X = 0.35;                         // אותו מרחק בין הקנים כמו בקלאסי
    const HV_SIZE = 1.35;                             // גודל החללית (1.35 = אותו רוחב כמו התותח הקלאסי עם הגלגלים)
    const hoverRig = new THREE.Group();
    hoverRig.visible = false;
    hoverRig.scale.setScalar(HV_SIZE);
    hoverRig.position.y = HV_BASE_Y;
    cannonGroup.add(hoverRig);

    function hvMerge(parts, material) {
        const pos = [], nor = [], uvs = [], cols = [];
        let anyColor = false;
        const tc = new THREE.Color();
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler();
        const sc = new THREE.Vector3(), ps = new THREE.Vector3();
        parts.forEach(pt => {
            let g = pt[0].clone();
            ps.set(pt[1] || 0, pt[2] || 0, pt[3] || 0);
            eu.set(pt[4] || 0, pt[5] || 0, pt[6] || 0);
            q.setFromEuler(eu);
            sc.set(pt[7] === undefined ? 1 : pt[7], pt[8] === undefined ? 1 : pt[8], pt[9] === undefined ? 1 : pt[9]);
            m4.compose(ps, q, sc);
            g.applyMatrix4(m4);
            if (g.index) g = g.toNonIndexed();
            pos.push(g.attributes.position.array);
            nor.push(g.attributes.normal.array);
            uvs.push(g.attributes.uv ? g.attributes.uv.array : new Float32Array((g.attributes.position.array.length / 3) * 2));
            // צבע לכל קודקוד (חינמי בזמן ריצה): מספר = צבע אחיד, פונקציה = מעבר צבע לפי המיקום
            const pa = g.attributes.position.array, ca = new Float32Array(pa.length);
            if (pt[10] !== undefined) {
                anyColor = true;
                if (typeof pt[10] === 'number') { tc.setHex(pt[10]); }
                for (let i = 0; i < pa.length; i += 3) {
                    if (typeof pt[10] === 'function') { const c3 = pt[10](pa[i], pa[i + 1], pa[i + 2]); ca[i] = c3[0]; ca[i + 1] = c3[1]; ca[i + 2] = c3[2]; }
                    else { ca[i] = tc.r; ca[i + 1] = tc.g; ca[i + 2] = tc.b; }
                }
            } else { ca.fill(1); }
            cols.push(ca);
        });
        const cat = arrs => {
            let n = 0; arrs.forEach(a => { n += a.length; });
            const out = new Float32Array(n); let o = 0;
            arrs.forEach(a => { out.set(a, o); o += a.length; });
            return out;
        };
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(cat(pos), 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(cat(nor), 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(cat(uvs), 2));
        if (anyColor) geo.setAttribute('color', new THREE.BufferAttribute(cat(cols), 3));
        const mesh = new THREE.Mesh(geo, material);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        return mesh;
    }

    // ---- חומרים (4 סטנדרטיים/בסיסיים + זכוכית + קרן) ----
    const hvHullMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, emissive: 0x00030f, roughness: 0.26, metalness: 0.88, side: THREE.DoubleSide, envMap: studioEnv, envMapIntensity: 0.8 });
    const hvBowlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, emissive: 0x00061a, roughness: 0.34, metalness: 0.85, side: THREE.DoubleSide, envMap: studioEnv, envMapIntensity: 0.5 });
    const hvDarkMat = new THREE.MeshStandardMaterial({ color: 0x0c1228, roughness: 0.5, metalness: 0.6, envMap: studioEnv, envMapIntensity: 0.25 });
    const hvSteelMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.28, metalness: 0.9, envMap: studioEnv, envMapIntensity: 1.0 });
    const HV_BLUE = 0x0015ff;   // הכחול של התותח המרחף (#0015FF)
    const hvGlowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });   // גווני כחול בזוהר (צבע לכל חלק), הפעימה משנה רק את הבהירות
    const hvLightMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
    const hvGlassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, emissive: 0x000c6e, roughness: 0.08, metalness: 0.30, envMap: studioEnv, envMapIntensity: 0.35 });   // כיפה אטומה ומבריקה
    // זוהר אורך לכל חריץ/נורה: מרובע רך עם דעיכה אליפטית, בחיבור-אור, צמוד לדופן (לא ערפל כללי). רשת אחת סטטית לגוף ועוד אחת לקנים.
    const hvSmearMat = new THREE.MeshBasicMaterial({
        map: (function () {
            const c = document.createElement('canvas');
            c.width = 128; c.height = 64;
            const cx = c.getContext('2d');
            cx.scale(1, 0.5);
            const gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
            gr.addColorStop(0.00, 'rgba(90,170,255,0.95)');
            gr.addColorStop(0.25, 'rgba(20,110,255,0.7)');
            gr.addColorStop(0.55, 'rgba(10,80,255,0.22)');
            gr.addColorStop(1.00, 'rgba(0,40,255,0)');
            cx.fillStyle = gr;
            cx.fillRect(0, 0, 128, 128);
            return new THREE.CanvasTexture(c);
        })(),
        transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    const hvBeamMat = new THREE.MeshBasicMaterial({ color: HV_BLUE, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const V2 = arr => arr.map(v => new THREE.Vector2(v[0], v[1]));
    const PI2 = Math.PI / 2;

    // מעברי צבע לכל קודקוד: מתכת כהה שמתבהרת כלפי מעלה עם גוון כחול עדין, בלי שום עלות בזמן ריצה
    const hvHullGrad = (x, y) => { const t = Math.max(0, Math.min(1, (y - 0.6) / 0.66)); const v = 0.115 + 0.17 * t; return [v * 0.96, v * 1.0, v * 1.10]; };
    const hvBowlGrad = (x, y) => { const t = Math.max(0, Math.min(1, y / 0.6)); const v = 0.07 + 0.11 * t; return [v * 0.92, v * 0.98, v * 1.22]; };
    const hvDomeGrad = (x, y) => { const t = Math.max(0, Math.min(1, (y - 1.20) / 0.55)); return [0.0 + 0.04 * t, 0.05 + 0.15 * t, 1.0]; };

    // ---- גוף: שכבה עליונה (מתכת כהה) ותחתית (כהה יותר), פרופיל חלק עם כתף מוגבהת ----
    hoverRig.add(hvMerge([[new THREE.LatheGeometry(V2([[1.50, 0.50], [1.50, 0.68], [1.44, 0.86], [1.30, 0.98], [1.05, 1.12], [0.80, 1.22], [0.66, 1.27], [0.001, 1.29]]), 44), 0, 0, 0, 0, 0, 0, 1, 1, 1, hvHullGrad], [new THREE.CylinderGeometry(0.66, 0.74, 0.30, 32), 0, 1.06, 0.46, 0, 0, 0, 1, 1, 1, 0x080e24]], hvHullMat));
    hoverRig.add(hvMerge([[new THREE.LatheGeometry(V2([[0.001, 0.00], [0.35, 0.03], [0.75, 0.14], [1.15, 0.30], [1.40, 0.40], [1.50, 0.50]]), 44), 0, 0, 0, 0, 0, 0, 1, 1, 1, hvBowlGrad]], hvBowlMat));

    // ---- פרטים כהים: קווי פאנלים, מסגרת כיפה, בסיס קנים, רגליות ----
    const hvDarkParts = [
        [new THREE.TorusGeometry(1.30, 0.022, 5, 48), 0, 0.98, 0, PI2, 0, 0],
        [new THREE.TorusGeometry(1.05, 0.022, 5, 44), 0, 1.12, 0, PI2, 0, 0],
        [new THREE.TorusGeometry(0.80, 0.022, 5, 40), 0, 1.22, 0, PI2, 0, 0],
        [new THREE.TorusGeometry(1.15, 0.022, 5, 44), 0, 0.33, 0, PI2, 0, 0],
        [new THREE.TorusGeometry(0.62, 0.05, 6, 32), 0, 1.21, 0.46, PI2, 0, 0],
        [new THREE.BoxGeometry(1.14, 0.24, 0.46), 0, 1.16, -0.74]
    ];
    hoverRig.add(hvMerge(hvDarkParts, hvDarkMat));

    // ---- זוהר טורקיז (MeshBasic): פס שפה, ליבת כיפה, אנטנה, מגיני דחף, כור מתחת ----
    const hvGlowParts = [
        [new THREE.TorusGeometry(1.46, 0.035, 7, 56), 0, 0.47, 0, PI2, 0, 0, 1, 1, 1, 0x0a3cc8],
        [new THREE.TorusGeometry(1.52, 0.022, 5, 56), 0, 0.58, 0, PI2, 0, 0, 1, 1, 1, 0x16306e],
        [new THREE.TorusGeometry(0.40, 0.05, 6, 24), 0, -0.01, 0, PI2, 0, 0, 1, 1, 1, 0x2f5bff],
        [new THREE.CylinderGeometry(0.30, 0.30, 0.03, 18), 0, -0.04, 0, 0, 0, 0, 1, 1, 1, 0x9ab8ff]
    ];
    const hvSlope = Math.atan2(0.16, 0.25);   // שיפוע הכתף של הגוף
    // נורות קטנות על המדרגה העליונה (כמו במטרה)
    for (let i = 0; i < 12; i++) {
        const phi = Math.PI / 2 + (i + 0.5) / 12 * Math.PI * 2;
        const pc = i % 2 ? 0x1a84ff : 0x3a9cff;
        hvGlowParts.push([new THREE.BoxGeometry(0.17, 0.035, 0.085).rotateX(hvSlope), Math.cos(phi) * 1.19, 1.06, Math.sin(phi) * 1.19, 0, Math.PI / 2 - phi, 0, 1, 1, 1, pc]);
    }
    // חריצי אור ארוכים על דופן הגוף: מעטפת כחולה-תכלכלה + פס ליבה בהיר דק
    for (let i = 0; i < 10; i++) {
        const phi = Math.PI / 2 + i / 10 * Math.PI * 2;
        hvGlowParts.push([new THREE.BoxGeometry(0.50, 0.11, 0.05).rotateX(-0.12), Math.cos(phi) * 1.492, 0.745, Math.sin(phi) * 1.492, 0, Math.PI / 2 - phi, 0, 1, 1, 1, 0x0a6cff]);
        hvGlowParts.push([new THREE.BoxGeometry(0.40, 0.045, 0.05).rotateX(-0.12), Math.cos(phi) * 1.500, 0.747, Math.sin(phi) * 1.500, 0, Math.PI / 2 - phi, 0, 1, 1, 1, 0x5ec0ff]);
    }
    hvGlowParts.push([new THREE.TorusGeometry(1.20, 0.028, 6, 52), 0, 0.345, 0, PI2, 0, 0, 1, 1, 1, 0x1070ff]);
    hoverRig.add(hvMerge(hvGlowParts, hvGlowMat));
    {
        const sm = [];
        for (let i = 0; i < 10; i++) {   // חריצים ארוכים בדופן
            const phi = Math.PI / 2 + i / 10 * Math.PI * 2;
            sm.push([new THREE.PlaneGeometry(0.86, 0.34).rotateX(-0.12), Math.cos(phi) * 1.525, 0.745, Math.sin(phi) * 1.525, 0, Math.PI / 2 - phi, 0]);
        }
        for (let i = 0; i < 12; i++) {   // נורות קטנות במדרגה העליונה
            const phi = Math.PI / 2 + (i + 0.5) / 12 * Math.PI * 2;
            sm.push([new THREE.PlaneGeometry(0.42, 0.24).rotateX(-1.1), Math.cos(phi) * 1.25, 1.12, Math.sin(phi) * 1.25, 0, Math.PI / 2 - phi, 0]);
        }
        const smm = hvMerge(sm, hvSmearMat);
        smm.renderOrder = 5;
        hoverRig.add(smm);
    }
    // ---- טבעת נורות לבנות שמסתובבת לאט סביב השפה ----
    const hvSpin = new THREE.Group();
    hoverRig.add(hvSpin);
    const hvLights = [];
    for (let i = 0; i < 16; i++) {
        const r = i / 16 * Math.PI * 2;
        hvLights.push([new THREE.SphereGeometry(i % 2 ? 0.04 : 0.058, 7, 6), Math.cos(r) * 1.53, 0.64, Math.sin(r) * 1.53, 0, 0, 0, 1, 1, 1, i % 2 ? 0x0a28ff : 0x3a58ff]);
    }

    // ---- ליבת האנרגיה הלבנה בתוך הכיפה והברקת זכוכית (רשת אחת) ----
    hoverRig.add(hvMerge([
        [new THREE.SphereGeometry(0.07, 8, 6), -0.25, 1.65, 0.77, 0, 0, 0.5, 2.2, 0.6, 0.6, 0xe8f0ff]
    ], hvLightMat));

    // ---- כיפת זכוכית (רשת שקופה אחת) ----
    hoverRig.add(hvMerge([[new THREE.SphereGeometry(0.58, 28, 14, 0, Math.PI * 2, 0, PI2), 0, 1.20, 0.46, 0, 0, 0, 1, 1.0, 1, hvDomeGrad]], hvGlassMat));

    // ---- קרן טרקטור שקופה מתחת (חרוט אחד) ----
    const hvBeam = hvMerge([[new THREE.CylinderGeometry(0.55, 1.05, 0.72, 24, 1, true), 0, -0.36, 0]], hvBeamMat);
    hoverRig.add(hvBeam);

    // ---- הקנים: זוג קנים אנכיים בחזית (קבוצה אחת שזזה ברתיעה) ----
    const hvBarrels = new THREE.Group();
    hoverRig.add(hvBarrels);
    const hvBarrelParts = [], hvBarrelGlow = [];
    [-HV_BARREL_X, HV_BARREL_X].forEach(bx => {
        // קנים כמו בעיצוב המטרה: בסיס רחב, שלושה מקטעים כהים עם טבעות אור ביניהם, צווארון וכיפת פלדה בקצה
        const bz = -0.74, DK = 0x424c5a, ST = 0xa4b0be;
        hvBarrelParts.push([new THREE.CylinderGeometry(0.30, 0.335, 0.36, 16), bx, 1.30, bz, 0, 0, 0, 1, 1, 1, 0x2a313c]);
        hvBarrelParts.push([new THREE.CylinderGeometry(0.215, 0.235, 0.28, 16), bx, 1.64, bz, 0, 0, 0, 1, 1, 1, DK]);
        hvBarrelParts.push([new THREE.CylinderGeometry(0.215, 0.215, 0.26, 16), bx, 1.95, bz, 0, 0, 0, 1, 1, 1, DK]);
        hvBarrelParts.push([new THREE.CylinderGeometry(0.205, 0.215, 0.16, 16), bx, 2.20, bz, 0, 0, 0, 1, 1, 1, DK]);
        hvBarrelParts.push([new THREE.CylinderGeometry(0.30, 0.22, 0.10, 16), bx, 2.29, bz, 0, 0, 0, 1, 1, 1, DK]);
        hvBarrelParts.push([new THREE.SphereGeometry(0.17, 16, 8, 0, Math.PI * 2, 0, PI2), bx, 2.34, bz, 0, 0, 0, 1, 0.85, 1, ST]);
        [1.49, 1.80, 2.10].forEach(gy => {
            hvBarrelGlow.push([new THREE.TorusGeometry(0.240, 0.040, 6, 22), bx, gy, bz, PI2, 0, 0, 1, 1, 1, 0x0a78ff]);
            hvBarrelGlow.push([new THREE.TorusGeometry(0.256, 0.020, 5, 22), bx, gy, bz, PI2, 0, 0, 1, 1, 1, 0xa6dcff]);
        });
    });
    hvBarrels.add(hvMerge(hvBarrelParts, hvSteelMat));
    hvBarrels.add(hvMerge(hvBarrelGlow, hvGlowMat));
    {
        const bs = [];
        [-HV_BARREL_X, HV_BARREL_X].forEach(bx => { [1.49, 1.80, 2.10].forEach(gy => bs.push([new THREE.PlaneGeometry(0.78, 0.30), bx, gy, -0.74 + 0.27, 0, 0, 0])); });
        const bsm = hvMerge(bs, hvSmearMat);
        bsm.renderOrder = 5;
        hvBarrels.add(bsm);
    }

    // כתם אור על הקרקע מתחת לתותח (במקום צל אמיתי)
    const hoverGlow = (function () {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const cx = c.getContext('2d');
        const gr = cx.createRadialGradient(32, 32, 2, 32, 32, 31);
        gr.addColorStop(0, 'rgba(0,21,255,0.85)');
        gr.addColorStop(0.5, 'rgba(0,21,255,0.35)');
        gr.addColorStop(1, 'rgba(0,21,255,0)');
        cx.fillStyle = gr;
        cx.fillRect(0, 0, 64, 64);
        const tex = new THREE.CanvasTexture(c);
        const m = new THREE.Mesh(
            new THREE.PlaneGeometry(3.4, 2.4),
            new THREE.MeshBasicMaterial({
                map: tex, transparent: true, opacity: 0.5, depthWrite: false, fog: false,
                polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4
            })
        );
        m.rotation.x = -Math.PI / 2;
        m.position.y = -TIRE_GROUND_DROP + 0.035;
        m.scale.set(HV_SIZE, HV_SIZE, 1);
        m.renderOrder = 3;
        m.visible = false;
        cannonGroup.add(m);
        return m;
    })();

    // טבעת אנרגיה שפועמת ומתרחבת על הקרקע מתחת לחללית (טקסטורה אחת, משתנה רק קנה מידה ושקיפות)
    const hoverRing = (function () {
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const cx = c.getContext('2d');
        const gr = cx.createRadialGradient(64, 64, 20, 64, 64, 62);
        gr.addColorStop(0, 'rgba(0,21,255,0)');
        gr.addColorStop(0.60, 'rgba(0,21,255,0)');
        gr.addColorStop(0.80, 'rgba(25,120,255,0.95)');
        gr.addColorStop(0.92, 'rgba(25,120,255,0.40)');
        gr.addColorStop(1, 'rgba(0,21,255,0)');
        cx.fillStyle = gr;
        cx.fillRect(0, 0, 128, 128);
        const m = new THREE.Mesh(
            new THREE.PlaneGeometry(3.6, 2.5),
            new THREE.MeshBasicMaterial({
                map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.6, depthWrite: false, fog: false,
                polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5
            })
        );
        m.rotation.x = -Math.PI / 2;
        m.position.y = -TIRE_GROUND_DROP + 0.04;
        m.renderOrder = 4;
        m.visible = false;
        cannonGroup.add(m);
        return m;
    })();

    const hoverRing2 = hoverRing.clone();            // טבעת שנייה באותו טקסטורה, בהפרש מחזור
    hoverRing2.material = hoverRing.material.clone();
    cannonGroup.add(hoverRing2);

    let hvLean = 0;
    function updateHoverCannon(time, dx) {
        const bob = Math.sin(time * 0.0024) * 0.08;
        const wantRoll = Math.max(-0.26, Math.min(0.26, -dx * 0.10));
        hvLean += (wantRoll - hvLean) * 0.15;
        hoverRig.position.y = HV_BASE_Y + bob;
        hoverRig.rotation.z = hvLean;
        hoverRig.rotation.x = Math.sin(time * 0.0017) * 0.02;
        hvBarrels.position.y = -Math.max(-0.04, Math.min(0.14, cannonRecoil * 3.0));
        hvSpin.rotation.y += 0.02;
        hvBeamMat.opacity = 0.17 + Math.sin(time * 0.006) * 0.05;
        hoverGlow.material.opacity = 0.58 - bob * 0.6;
        const ph = (time * 0.00075) % 1;                    // מחזור פעימה של כ-1.3 שניות
        hoverRing.scale.set((0.72 + ph * 0.55) * HV_SIZE, (0.72 + ph * 0.55) * HV_SIZE, 1);
        hoverRing.material.opacity = 1.0 * (1 - ph) * Math.min(1, ph * 6);
        const ph2 = (ph + 0.5) % 1;
        hoverRing2.scale.set((0.72 + ph2 * 0.55) * HV_SIZE, (0.72 + ph2 * 0.55) * HV_SIZE, 1);
        hoverRing2.material.opacity = 0.8 * (1 - ph2) * Math.min(1, ph2 * 6);
        hvSmearMat.opacity = 0.58 + 0.10 * Math.sin(time * 0.004);
        hvGlowMat.color.setScalar(1.0 + 0.16 * Math.sin(time * 0.004));        // הזוהר "נושם"
        hvGlassMat.emissiveIntensity = 1.0 + 0.35 * Math.sin(time * 0.004 + 1);   // והכיפה מתחלפת בין בהיר לכהה
    }

    // כשהתותח המרחף או הטנק פעילים מסתירים את כל שאר החלקים של התותח (נשמר מצב קודם ומוחזר בהחלפה)
    let soloSavedVis = null;
    function leaveSoloLook() {
        if (soloSavedVis) cannonGroup.children.forEach((c, i) => { if (i < soloSavedVis.length) c.visible = soloSavedVis[i]; });
        soloSavedVis = null;
        [hoverRig, hoverGlow, hoverRing, hoverRing2].forEach(o => { o.visible = false; });
        updateWallpaperBlob();
    }
    function enterSoloLook(parts) {
        soloSavedVis = cannonGroup.children.map(c => c.visible);
        cannonGroup.children.forEach(c => { c.visible = parts.includes(c); });
        updateWallpaperBlob();
    }

    // ==========================================
    // איחוד חלקים קבועים להפחתת קריאות ציור (draw calls)
    // ==========================================
    // כל רשת נפרדת עולה קריאת ציור משלה. כאן מחברים רשתות שזזות יחד (קבועות זו ביחס לזו) ויש להן אותו חומר
    // לרשת אחת: אותו מראה בדיוק, פחות קריאות. חלקים שזזים לבד (מתלים, קפיצים, חלקים שמוסתרים/מוצגים) לא נוגעים.
    // מאחדים רק ילדים ישירים של הקבוצה שנשלחת, כך שכל קבוצה שמוסתרת או מוצגת (כמו הצמיג החלק) נשארת שלמה.
    function mergeStaticMeshes(root, exclude) {
        root.updateMatrixWorld(true);
        const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
        const buckets = new Map();
        root.children.slice().forEach(c => {
            if (!c.isMesh || c.isInstancedMesh || c.isSkinnedMesh || Array.isArray(c.material)) return;
            if (exclude && exclude.has(c)) return;
            const g = c.geometry;
            if (!g || !g.attributes.position || !g.attributes.normal) return;
            const key = c.material.uuid + '|' + (c.castShadow ? 1 : 0) + (c.receiveShadow ? 1 : 0) + '|' +
                c.renderOrder + '|' + c.visible + '|' + Object.keys(g.attributes).sort().join(',');
            if (!buckets.has(key)) buckets.set(key, []);
            buckets.get(key).push(c);
        });
        let removed = 0, added = 0;
        buckets.forEach(list => {
            if (list.length < 2) return;
            const names = Object.keys(list[0].geometry.attributes);
            const data = {};
            names.forEach(n => { data[n] = []; });
            const rel = new THREE.Matrix4();
            const nm = new THREE.Matrix3();
            const v = new THREE.Vector3();
            list.forEach(c => {
                const g = c.geometry;
                rel.multiplyMatrices(inv, c.matrixWorld);
                nm.getNormalMatrix(rel);
                const flip = rel.determinant() < 0;
                const idx = g.index;
                const triCount = (idx ? idx.count : g.attributes.position.count) / 3;
                for (let t = 0; t < triCount; t++) {
                    const order = flip ? [0, 2, 1] : [0, 1, 2];
                    for (let k = 0; k < 3; k++) {
                        const vi = idx ? idx.getX(t * 3 + order[k]) : t * 3 + order[k];
                        names.forEach(n => {
                            const at = g.attributes[n];
                            if (n === 'position') {
                                v.fromBufferAttribute(at, vi).applyMatrix4(rel);
                                data[n].push(v.x, v.y, v.z);
                            } else if (n === 'normal') {
                                v.fromBufferAttribute(at, vi).applyMatrix3(nm).normalize();
                                data[n].push(v.x, v.y, v.z);
                            } else {
                                for (let q = 0; q < at.itemSize; q++) data[n].push(at.array[vi * at.itemSize + q]);
                            }
                        });
                    }
                }
            });
            const mg = new THREE.BufferGeometry();
            names.forEach(n => {
                mg.setAttribute(n, new THREE.Float32BufferAttribute(data[n], list[0].geometry.attributes[n].itemSize));
            });
            const first = list[0];
            const merged = new THREE.Mesh(mg, first.material);
            merged.castShadow = first.castShadow;
            merged.receiveShadow = first.receiveShadow;
            merged.renderOrder = first.renderOrder;
            merged.visible = first.visible;
            root.add(merged);
            list.forEach(c => root.remove(c));
            removed += list.length;
            added += 1;
        });
        return { removed, added };
    }
    {
        const keep = new Set();
        suspensionLinks.forEach(L => keep.add(L.mesh));
        suspensionJoints.forEach(J => keep.add(J.mesh));
        suspensionOuterParts.forEach(P => keep.add(P.mesh));
        wheelOuter_smooth.forEach(w => w.extra.forEach(m => keep.add(m)));
        classicBodyParts.forEach(m => keep.add(m));
        let saved = 0;
        // גלגלים: כל קבוצה (צמיג, ציר) בנפרד
        classicCannonWheels.forEach(wo => {
            const spin = wo.userData.spinGroup;
            [spin, ...spin.children.filter(c => c.isGroup)].forEach(grp => {
                const r = mergeStaticMeshes(grp, keep);
                saved += r.removed - r.added;
            });
        });
        window.__mergeSaved = saved;
    }

    // ---- שרטוטי פאנלים: קווי חיבור חרוטים בין לוחות מתכת (כמו בחלליות) ----
    // רק על הלוחות הגדולים של הגוף. הקווים סימטריים ומותאמים לגודל של כל חלק: מסגרת פנימית,
    // קו אמצע לאורך ולרוחב, וברגים בפינות. הם מחושבים במתמטיקה (בלי תמונה), ולכן חדים בכל רזולוציה.
    // על משטחים מעוגלים (כיפות, פינות עגולות, קפיצים) הקווים נעלמים, כדי שלא יימתחו.
    // לבטל: PANEL_LINES = false. עוצמה: PANEL_STRENGTH (0 - 1). רוחב החריץ: PANEL_WIDTH (ביחידות עולם).
    const PANEL_LINES = true;
    const PANEL_STRENGTH = 1.0;
    const PANEL_WIDTH = 0.014;
    const PANEL_MIN_SIZE = 1.8;   // חלק נחשב 'לוח גוף' אם המידה הגדולה שלו לפחות כזו
    const METAL_LOOK = 0.65;      // מינימום 'מתכתיות' לחלקי המתכת (0 = צבע, 1 = מתכת מלאה)
    let classicFx = null;          // השתקפות + הצללה של התותח, בשביל המודל מ-Blender שנטען אחר כך
    {
        const pnK = { value: new THREE.Vector2(PANEL_WIDTH, PANEL_STRENGTH) };
        // מראה מתכתי ותלת-ממדי (כמה פעולות חשבון לכל פיקסל, בלי טקסטורות ובלי משולשים נוספים):
        // 1. אור קצה חם בשוליים של כל חלק (פרנל) - הצורה בולטת מהרקע כמו מתכת אמיתית.
        // 2. הצללה רכה מלמטה (כמו AO) - החלקים התחתונים כהים יותר, נותן עומק.
        const M3D_RIM = 0.9;      // עוצמת אור הקצה
        const M3D_SHADE = 0.45;    // כמה החלק התחתון כהה יותר
        const m3dK = { value: new THREE.Vector2(M3D_RIM, M3D_SHADE) };
        const addMetal3D = shader => {
            shader.uniforms.m3dK = m3dK;
            shader.uniforms.m3Sky = cannonTint.sky; shader.uniforms.m3Ground = cannonTint.ground; shader.uniforms.m3Rim = cannonTint.rim;
            shader.vertexShader = 'varying float vM3Y;\n' + shader.vertexShader.replace('#include <worldpos_vertex>',
                '#include <worldpos_vertex>\n vM3Y = (modelMatrix * vec4(transformed, 1.0)).y;');
            shader.fragmentShader = 'uniform vec2 m3dK;\nuniform vec3 m3Sky;\nuniform vec3 m3Ground;\nuniform vec3 m3Rim;\nvarying float vM3Y;\n' + shader.fragmentShader
                .replace('#include <normal_fragment_maps>', [
                    '#include <normal_fragment_maps>',
                    // נגד הבהובים: איפה שהמשטח מתעקם מהר על המסך (קפיצים, ברגים, קצוות), הברק נעשה רחב ורך יותר במקום לנצנץ
                    ' { vec3 saD = fwidth(normal); float saK = min(2.0 * dot(saD, saD), 0.22);',
                    '   roughnessFactor = sqrt(roughnessFactor * roughnessFactor + saK); }'].join('\n'))
                .replace('#include <tonemapping_fragment>', [
                    ' {',
                    '  float m3Up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));',
                    '  float m3Shade = mix(1.0 - m3dK.y, 1.0, smoothstep(0.3, 2.1, vM3Y));',            // נמוך = כהה יותר (צל מגע)
                    '  m3Shade *= 1.0 + (m3Up > 0.0 ? 0.22 : 0.40) * m3Up;',
                    '  vec3 m3Hemi = mix(m3Ground, m3Sky, m3Up * 0.5 + 0.5);',                       // גוון שמיים מלמעלה, גוון קרקע מלמטה
                    '  vec3 m3Col = gl_FragColor.rgb * m3Shade * mix(vec3(1.0), m3Hemi * 1.3, 0.38);',
                    '  m3Col += m3Ground * max(-m3Up, 0.0) * 0.045;',                                  // החזר אור חם מהחול על הפנים התחתונות
                    '  float m3Fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0) * smoothstep(-0.3, 0.6, m3Up);',
                    '  m3Col += m3Rim * m3Fr * m3dK.x * 0.75 * clamp(m3Shade, 0.0, 1.0);',              // אור קצה בשוליים העליונים
                    '  gl_FragColor.rgb = m3Col;',
                    ' }',
                    '#include <tonemapping_fragment>'].join('\n'));
        };
        const addPanels = shader => {
            addMetal3D(shader);
            shader.uniforms.pnK = pnK;
            shader.vertexShader = 'attribute vec3 pnC;\nattribute vec3 pnH;\nvarying vec3 vPnP;\nvarying vec3 vPnN;\nvarying vec3 vPnC;\nvarying vec3 vPnH;\n'
                + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPnP = position; vPnN = normal; vPnC = pnC; vPnH = pnH;');
            shader.fragmentShader = [
                'uniform vec2 pnK;', 'varying vec3 vPnP;', 'varying vec3 vPnN;', 'varying vec3 vPnC;', 'varying vec3 vPnH;',
                'float pnLine(float d, float w) { float aa = max(fwidth(d), 1e-5); return 1.0 - smoothstep(w - aa * 0.75, w + aa * 0.75, abs(d)); }',
                ''].join('\n') + shader.fragmentShader
                .replace('#include <map_fragment>', [
                    '#include <map_fragment>',
                    ' float pnCore = 0.0, pnLip = 0.0;',
                    ' {',
                    '  vec3 pa = abs(normalize(vPnN));',
                    '  float pnFlat = smoothstep(0.94, 0.99, max(pa.x, max(pa.y, pa.z)));',   // רק משטחים ישרים
                    '  vec3 p = vPnP - vPnC, h = max(vPnH, vec3(0.001));',
                    '  vec2 q; vec2 hh;',
                    '  if (pa.z >= pa.x && pa.z >= pa.y) { q = p.xy; hh = h.xy; }',        // חזית/גב
                    '  else if (pa.x >= pa.y) { q = p.zy; hh = h.zy; }',                   // צדדים
                    '  else { q = p.xz; hh = h.xz; }',                                      // למעלה/למטה
                    '  float w = pnK.x, L = w * 1.7;',
                    '  vec2 fr = hh * vec2(0.84, 0.68);',                                   // מסגרת פנימית
                    '  float inU = step(abs(q.y), fr.y + w), inV = step(abs(q.x), fr.x + w);',
                    '  pnCore = max(pnCore, pnLine(abs(q.x) - fr.x, w) * inU);',
                    '  pnCore = max(pnCore, pnLine(abs(q.y) - fr.y, w) * inV);',
                    '  pnCore = max(pnCore, pnLine(q.x, w) * inU * step(0.22, hh.y));',     // קו אמצע אנכי
                    '  pnCore = max(pnCore, pnLine(q.y, w) * inV * step(0.22, hh.y));',     // קו אמצע אופקי
                    '  pnLip = max(pnLip, pnLine(abs(q.x) - fr.x - L, w * 0.55) * inU);',  // שפה בהירה צמודה לחריץ
                    '  pnLip = max(pnLip, pnLine(q.y - fr.y - L, w * 0.55) * inV);',
                    '  pnLip = max(pnLip, pnLine(-q.y - fr.y + L, w * 0.55) * inV);',
                    '  pnLip = max(pnLip, pnLine(q.x - L, w * 0.55) * inU * step(0.22, hh.y));',
                    '  pnLip = max(pnLip, pnLine(q.y - L, w * 0.55) * inV * step(0.22, hh.y));',
                    '  vec2 bq = abs(q) - (fr - hh * 0.07);',                               // ברגים בפינות המסגרת
                    '  float bolt = 1.0 - smoothstep(w * 1.6 - fwidth(bq.x), w * 1.6 + fwidth(bq.x), length(bq));',
                    '  pnCore = max(pnCore, bolt * 0.85);',
                    '  float k = pnFlat * pnK.y;',
                    '  pnCore *= k; pnLip *= k * (1.0 - pnCore);',
                    ' }',
                    ' diffuseColor.rgb *= (1.0 - 0.58 * pnCore) * (1.0 + 0.32 * pnLip);'].join('\n'))
                .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * (1.0 + 0.5 * pnCore - 0.45 * pnLip), 0.04, 1.0);');
        };
        // השתקפות שקיעה: שמיים סגולים-כתומים, פס אופק בהיר, חול חם למטה. נבנית פעם אחת, משותפת לכל המתכת.
        let cannonSunsetEnv = null;
        try {
            const ec = document.createElement('canvas'); ec.width = 256; ec.height = 128;
            const eg = ec.getContext('2d');
            const gr = eg.createLinearGradient(0, 0, 0, 128);
            gr.addColorStop(0.00, '#5e4c6e'); gr.addColorStop(0.30, '#c0785a'); gr.addColorStop(0.46, '#ffcf8a');
            gr.addColorStop(0.50, '#fff0cc'); gr.addColorStop(0.52, '#7a5630'); gr.addColorStop(0.70, '#3e2c18'); gr.addColorStop(1.00, '#17110a');
            eg.fillStyle = gr; eg.fillRect(0, 0, 256, 128);
            [[64, 50, 30, 'rgba(255,225,160,0.95)'], [192, 40, 22, 'rgba(255,240,215,0.7)']].forEach(([x, y, r, col]) => {
                const gg = eg.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, col); gg.addColorStop(1, 'rgba(255,230,180,0)');
                eg.fillStyle = gg; eg.fillRect(x - r, y - r, r * 2, r * 2);
            });
            // 'אורות סטודיו': פסים בהירים רכים בשמיים שיוצרים ברק ארוך ונקי על המתכת (כמו בצילומי רכב)
            [[20, 18, 70, 7, 0.55], [150, 26, 60, 6, 0.45], [100, 8, 90, 4, 0.35]].forEach(([x, y, w, h, a]) => {
                const sg = eg.createLinearGradient(0, y - h, 0, y + h);
                sg.addColorStop(0, 'rgba(255,245,230,0)'); sg.addColorStop(0.5, `rgba(255,245,230,${a})`); sg.addColorStop(1, 'rgba(255,245,230,0)');
                eg.fillStyle = sg; eg.fillRect(x, y - h, w, h * 2);
            });
            eg.fillStyle = 'rgba(255,250,235,0.55)'; eg.fillRect(0, 63, 256, 1.5);   // קו אופק חד = קו ברק נקי לאורך הגוף
            const et = new THREE.CanvasTexture(ec); et.encoding = THREE.sRGBEncoding;
            const pm = new THREE.PMREMGenerator(renderer);
            cannonSunsetEnv = pm.fromEquirectangular(et).texture;
            et.dispose(); pm.dispose();
        } catch (e) { cannonSunsetEnv = null; }
        // שרטוטים בסגנון גרסה 218 לגוף הקלאסי בלבד (לא על הכיפה)
        const SCRATCH_STRENGTH = 1.0, SCRATCH_SCALE = 0.5;
        const S = 256, RES = 512;   // הציור מתוכנן ב-256 ונשמר ב-512 לחדות
        const cc = document.createElement('canvas'); cc.width = cc.height = RES;
        const cx = cc.getContext('2d');
        cx.scale(RES / S, RES / S);
        cx.fillStyle = 'rgb(128,128,128)'; cx.fillRect(0, 0, S, S);   // 128 = בלי שינוי
        let seed = 11;
        const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        const tiled = fn => { for (let ox = -S; ox <= S; ox += S) for (let oy = -S; oy <= S; oy += S) fn(ox, oy); };   // רציף מעבר לקצוות
        const groove = (x1, y1, x2, y2) => {   // חריץ כהה + שפה בהירה צמודה
            tiled((ox, oy) => {
                cx.lineCap = 'square';
                cx.strokeStyle = 'rgba(230,230,230,0.75)'; cx.lineWidth = 1.6;
                cx.beginPath(); cx.moveTo(x1 + ox + 2.2, y1 + oy + 2.2); cx.lineTo(x2 + ox + 2.2, y2 + oy + 2.2); cx.stroke();
                cx.strokeStyle = 'rgba(10,10,10,0.95)'; cx.lineWidth = 2.6;
                cx.beginPath(); cx.moveTo(x1 + ox, y1 + oy); cx.lineTo(x2 + ox, y2 + oy); cx.stroke();
            });
        };
        const rect = (x, y, w, h) => { groove(x, y, x + w, y); groove(x + w, y, x + w, y + h); groove(x + w, y + h, x, y + h); groove(x, y + h, x, y); };
        // חלוקה ללוחות: רשת לא אחידה (רציפה בקצוות)
        const cols = [0, 92, 170], rows = [0, 70, 150, 205];
        cols.forEach(x => groove(x, 0, x, S));
        rows.forEach((y, ri) => {   // קווים אופקיים, כל שורה נשברת במקום אחר כמו לוחות מוזזים
            const a = cols[ri % cols.length], b = cols[(ri + 1) % cols.length];
            groove(0, y, S, y);
            if (ri % 2) groove(a + 40, y, a + 40, rows[(ri + 1) % rows.length] || S);
        });
        // לוחות פנימיים קטנים ופתחי שירות
        rect(110, 18, 40, 30); rect(20, 165, 52, 24); rect(186, 85, 50, 46); rect(196, 92, 30, 32);
        // קווי שירות קצרים בצורת L, כמו מעגלים על הכדור הזהב
        [[30, 30, 60, 30, 60, 52], [120, 95, 150, 95, 150, 130], [180, 220, 230, 220, 230, 240], [100, 180, 100, 200, 140, 200]]
            .forEach(([a, b, c, d, e, f]) => { groove(a, b, c, d); groove(c, d, e, f); });
        // ברגים קטנים בפינות הלוחות
        [[8, 8], [84, 8], [100, 62], [162, 62], [178, 142], [248, 142], [8, 197], [84, 197]].forEach(([x, y]) => tiled((ox, oy) => {
            cx.fillStyle = 'rgba(15,15,15,0.9)'; cx.beginPath(); cx.arc(x + ox, y + oy, 2.6, 0, Math.PI * 2); cx.fill();
            cx.fillStyle = 'rgba(235,235,235,0.8)'; cx.beginPath(); cx.arc(x + ox - 0.8, y + oy - 0.8, 1.1, 0, Math.PI * 2); cx.fill();
        }));
        // מחשבים מראש את השיפוע של כל פיקסל (לעומק החריצים) ושומרים אותו בערוצי הצבע: אדום = גובה, ירוק/כחול = שיפוע.
        // כך העומק חלק וחד, ועדיין רק דגימה אחת בכל פיקסל.
        {
            // ריכוך קל של הקווים (פחות ריצוד בתנועה). להגדיל = רך יותר, 0 = חד לגמרי
            const SCRATCH_SOFTEN = 1.3;
            if (SCRATCH_SOFTEN > 0) {
                const tmp = document.createElement('canvas'); tmp.width = tmp.height = RES;
                const tx = tmp.getContext('2d'); tx.filter = `blur(${SCRATCH_SOFTEN}px)`;
                for (let ox = -RES; ox <= RES; ox += RES) for (let oy = -RES; oy <= RES; oy += RES) tx.drawImage(cc, ox, oy);   // רציף בקצוות
                cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, RES, RES); cx.drawImage(tmp, 0, 0);
            }
            const id = cx.getImageData(0, 0, RES, RES), d = id.data, h = new Float32Array(RES * RES);
            for (let k = 0; k < RES * RES; k++) h[k] = d[k * 4 + 1] / 255;
            const H = (x, y) => h[((y + RES) % RES) * RES + ((x + RES) % RES)];
            for (let y = 0; y < RES; y++) for (let x = 0; x < RES; x++) {
                const gx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x - 1, y) - H(x - 1, y + 1)) / 8;
                const gy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1) - H(x - 1, y - 1) - 2 * H(x, y - 1) - H(x + 1, y - 1)) / 8;
                const k = (y * RES + x) * 4;
                d[k] = Math.round(H(x, y) * 255);
                d[k + 1] = Math.max(0, Math.min(255, Math.round(128 + gx * 255)));
                d[k + 2] = Math.max(0, Math.min(255, Math.round(128 - gy * 255)));   // הטקסטורה הפוכה לאורך
                d[k + 3] = 255;
            }
            cx.putImageData(id, 0, 0);
        }
        const scratchTex = new THREE.CanvasTexture(cc);
        scratchTex.wrapS = scratchTex.wrapT = THREE.RepeatWrapping;
        scratchTex.anisotropy = 8;   // קווים חדים גם על משטחים נטויים
        scratchTex.minFilter = THREE.LinearMipmapLinearFilter;   // מעבר רך בין רמות פירוט = בלי ריצוד בתנועה
        const scratchUniforms = { scratchMap: { value: scratchTex }, scratchK: { value: new THREE.Vector2(SCRATCH_SCALE, SCRATCH_STRENGTH) } };
        const addScratches = shader => {
            shader.uniforms.scratchMap = scratchUniforms.scratchMap;
            shader.uniforms.scratchK = scratchUniforms.scratchK;
            // כיווני המשטח מחושבים מראש (לפי הצורה של החלק) - בלי חישובי מסך שמהבהבים כשהתותח זז
            shader.vertexShader = 'varying vec3 vScrP;\nvarying vec3 vScrN;\nvarying vec3 vScrTU;\nvarying vec3 vScrTV;\n' + shader.vertexShader.replace('#include <begin_vertex>',
                '#include <begin_vertex>\n vScrP = position; vScrN = normal;\n'
                + ' vec3 scAv = abs(normal);\n'
                + ' vec3 scU = (scAv.x > scAv.y && scAv.x > scAv.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);\n'
                + ' vec3 scV = (scAv.x > scAv.y && scAv.x > scAv.z) ? vec3(0.0, 1.0, 0.0) : ((scAv.y > scAv.z) ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0));\n'
                + ' vScrTU = normalize(normalMatrix * scU); vScrTV = normalize(normalMatrix * scV);');
            shader.fragmentShader = 'uniform sampler2D scratchMap;\nuniform vec2 scratchK;\nvarying vec3 vScrP;\nvarying vec3 vScrN;\nvarying vec3 vScrTU;\nvarying vec3 vScrTV;\n' + shader.fragmentShader
                .replace('#include <map_fragment>', [
                    '#include <map_fragment>',
                    ' vec3 scA = abs(vScrN);',
                    ' vec2 scUv = (scA.x > scA.y && scA.x > scA.z) ? vScrP.zy : ((scA.y > scA.z) ? vScrP.xz : vScrP.xy);',
                    ' vec2 scTc = scUv * scratchK.x;',
                    ' vec4 scS = texture2D(scratchMap, scTc);',
                    ' float scT = scS.r * 2.0 - 1.0;',
                    ' vec2 scG = (scS.gb - 0.5) * 2.0 * 512.0;',   // שיפוע הגובה לכל יחידת טקסטורה   // -1 כתם, 0 רגיל, 1 שריטה
                    ' diffuseColor.rgb *= 1.0 + scT * (scT < 0.0 ? 0.62 : 0.30) * scratchK.y;'].join('\n'))
                .replace('#include <normal_fragment_maps>', [
                    '#include <normal_fragment_maps>',
                    ' {',   // עומק לחריצים: הנורמל מוטה לפי שיפוע הגובה שנשמר בטקסטורה, בכיווני המשטח הקבועים (יציב בתנועה)
                    '  vec2 scDH = scG * scratchK.x * scratchK.y * 0.0075;',
                    '  normal = normalize(normal - clamp(scDH.x, -0.8, 0.8) * vScrTU + clamp(scDH.y, -0.8, 0.8) * vScrTV);',
                    ' }'].join('\n'))
                .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * (1.0 - max(scT, 0.0) * 0.6 * scratchK.y - min(scT, 0.0) * 0.4 * scratchK.y), 0.04, 1.0);');
        };
        const classicLineMats = new Set(), noLineMats = new Set([turBlueMat, turMetalMat]);
        classicBodyParts.forEach(part => part.traverse(o => {
            const m = o.material;
            if (o.isMesh && m && !Array.isArray(m) && m.isMeshStandardMaterial && !m.transparent && !m.map && (m.metalness || 0) >= 0.12 && !noLineMats.has(m)) classicLineMats.add(m);
        }));
        const skipMats = new Set([chromeMat, gunmetalMat, hubDarkMat]);   // חישוקי הגלגלים נשארים כמו שהם
        const metalMats = new Set(), panelMats = new Set();
        const isMetal = m => m && !Array.isArray(m) && m.isMeshStandardMaterial && !m.transparent && !m.map
            && (m.metalness || 0) >= 0.12 && !((m.transmission || 0) > 0) && !skipMats.has(m);
        const sizeOf = g => { if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox.getSize(new THREE.Vector3()); };
        cannonGroup.traverse(o => {
            if (!o.isMesh || o.isInstancedMesh || !isMetal(o.material)) return;
            metalMats.add(o.material);
            const sz = sizeOf(o.geometry);
            if (PANEL_LINES && !classicLineMats.has(o.material) && !noLineMats.has(o.material) && Math.max(sz.x, sz.y, sz.z) >= PANEL_MIN_SIZE && o.material.onBeforeCompile.toString().length <= 30) panelMats.add(o.material);
        });
        // כל חלק שמשתמש בחומר עם שרטוטים מקבל את המרכז והגודל שלו (כדי שהקווים יתאימו לחלק)
        cannonGroup.traverse(o => {
            if (!o.isMesh || !panelMats.has(o.material) || o.geometry.attributes.pnC) return;
            const g = o.geometry, n = g.attributes.position.count;
            const bb = g.boundingBox || (g.computeBoundingBox(), g.boundingBox);
            const c = bb.getCenter(new THREE.Vector3()), hs = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5);
            const ca = new Float32Array(n * 3), ha = new Float32Array(n * 3);
            for (let k = 0; k < n; k++) { ca[k * 3] = c.x; ca[k * 3 + 1] = c.y; ca[k * 3 + 2] = c.z; ha[k * 3] = hs.x; ha[k * 3 + 1] = hs.y; ha[k * 3 + 2] = hs.z; }
            g.setAttribute('pnC', new THREE.BufferAttribute(ca, 3));
            g.setAttribute('pnH', new THREE.BufferAttribute(ha, 3));
        });
        metalMats.forEach(m => {
            if (classicLineMats.has(m)) {
                m.onBeforeCompile = sh => { addScratches(sh); addMetal3D(sh); };
                m.extensions = Object.assign(m.extensions || {}, { derivatives: true });
            } else if (panelMats.has(m)) {
                m.onBeforeCompile = addPanels;
                m.extensions = Object.assign(m.extensions || {}, { derivatives: true });
            } else if (m.onBeforeCompile.toString().length <= 30) m.onBeforeCompile = addMetal3D;
            // מראה מתכתי: השתקפות שקיעה חמה, יותר מתכת ופחות מט
            if (!m.envMap && cannonSunsetEnv) { m.envMap = cannonSunsetEnv; m.envMapIntensity = 1.0; }
            else if (m.envMap) m.envMapIntensity = Math.max(m.envMapIntensity, 1.0);
            m.metalness = Math.max(m.metalness, METAL_LOOK);
            m.roughness = Math.max(0.16, m.roughness * 0.75);
            m.needsUpdate = true;
        });
        cannonGroup.traverse(o => {   // כל המתכת בשני התותחים משקפת את אותה סביבה (מראה אחיד)
            const m = o.material;
            if (o.isMesh && m && !Array.isArray(m) && m.isMeshStandardMaterial && m.envMap && m.envMap !== cannonSunsetEnv && cannonSunsetEnv && !m.transparent) { m.envMap = cannonSunsetEnv; m.needsUpdate = true; }
        });
        cannonGroup.traverse(o => {   // חלקים עם עור צבוע מקבלים את אותה השתקפות שקיעה
            const m = o.material;
            if (o.isMesh && m && !Array.isArray(m) && m.userData && m.userData.wantEnv && !m.envMap && cannonSunsetEnv) {
                m.envMap = cannonSunsetEnv; m.envMapIntensity = m.userData.wantEnv; m.needsUpdate = true;
            }
        });
        // תאורה מתקדמת לכל חלקי התותח (גם חלקים עם עור צבוע וגם הצמיגים)
        cannonGroup.traverse(o => {
            const m = o.material;
            if (!o.isMesh || !m || Array.isArray(m) || !m.isMeshStandardMaterial || m.onBeforeCompile.toString().length > 30) return;
            m.onBeforeCompile = addMetal3D; m.needsUpdate = true;
        });
        cannonGroup.traverse(o => {   // חישובי נגד-הבהוב צריכים את הרחבה הזו (קיימת בכל טלפון)
            const m = o.material;
            if (o.isMesh && m && !Array.isArray(m) && m.isMeshStandardMaterial) m.extensions = Object.assign(m.extensions || {}, { derivatives: true });
        });
        // כיפת הקלאסי: זכוכית מבריקה במקום 'מתכת' - השתקפות חדה של השמיים ופסי האור, צבע כחול עמוק יותר
        if (typeof turBlueMat !== 'undefined' && !CLASSIC_SKIN) {
            turBlueMat.metalness = 0.0; turBlueMat.roughness = 0.08;
            turBlueMat.envMap = cannonSunsetEnv; turBlueMat.envMapIntensity = 0.55;
            turBlueMat.emissive.setHex(0x000204); turBlueMat.needsUpdate = true;
        }
        if (typeof turMetalMat !== 'undefined' && !CLASSIC_SKIN) {   // פס הכיפה: מתכת כהה מלוטשת
            turMetalMat.metalness = 0.9; turMetalMat.roughness = 0.22; turMetalMat.needsUpdate = true;
        }
        window.__scratchMats = panelMats.size;
        classicFx = { env: cannonSunsetEnv, metal3D: addMetal3D };
    }

    // ==========================================================
    // התותח הקלאסי מ-Blender (classic-cannon.glb): גוף, כיפה, טבעת, קנים וגלגלים.
    // המתלים, הרתיעה, סיבוב הגלגלים והירי ממשיכים לעבוד כמו קודם - רק הצורה מוחלפת.
    // אם הקובץ לא נטען (אין רשת וכו'), נשאר התותח הישן שנבנה בקוד.
    // ==========================================================
    const CLASSIC_GLB = CLASSIC_TOON_ON ? 'classic-cannon-toon.glb?v=1' : 'classic-cannon.glb?v=9';

    function classicGlbMat(src, hex, opts, plain) {
        const m = src.clone();
        m.vertexColors = false;
        if (hex != null) m.color.setHex(hex);
        if (opts) Object.assign(m, opts);
        m.onBeforeCompile = plain && classicFx ? classicFx.metal3D : src.onBeforeCompile;   // plain = בלי רשת השריטות
        m.extensions = Object.assign({}, src.extensions, { derivatives: true });
        if (!m.envMap && classicFx && classicFx.env) m.envMap = classicFx.env;
        if (m.onBeforeCompile.toString().length <= 30 && classicFx) m.onBeforeCompile = classicFx.metal3D;
        m.needsUpdate = true;
        return m;
    }
    // ==========================================================
    // התותח המשוריין (armored-cannon.glb): אותו שלד, גלגלים ומתלים של הקלאסי, עם גוף משוריין,
    // קנים גבוהים על תושבת, כיסויי גלגלים וצבעים שחור-כחול. בזמן שהוא פעיל מחליפים רק את הגוף והקנים,
    // מוסיפים את כיסויי הגלגלים, ומחליפים חומרים בחלקים המשותפים (צמיגים, חישוקים, זרועות, קפיצים).
    // ==========================================================
    const ARMORED_GLB = CLASSIC_TOON_ON ? 'armored-cannon-toon.glb?v=1' : 'armored-cannon.glb?v=2';
    const ARMORED_MUZZLE_Y = 3.10;            // פתח הקנים של התותח המשוריין (במודל)
    const classicParts = { body: null, barrels: null };
    const armored = { ready: false, body: null, barrels: null, barrelsY: 0, fenders: [], swaps: [] };
    function applyArmoredLook(on) {
        if (!armored.ready) return;
        if (classicParts.body) classicParts.body.visible = !on;
        if (classicParts.barrels) classicParts.barrels.visible = !on;
        armored.body.visible = on;
        armored.barrels.visible = on;
        armored.fenders.forEach(f => { f.visible = on; });
        armored.swaps.forEach(w => { w.mesh.material = on ? w.armored : w.classic; });
        idleRedraw(30);
    }
    function applyArmoredGlb(gltf) {
        if (!classicGlbActive) return;
        const root = gltf.scene;
        const body = root.getObjectByName('CL_Body'), bars = root.getObjectByName('CL_Barrels');
        if (!body || !bars) return;
        const mats = {};
        if (CLASSIC_TOON) {   // ---- קרטון: אותם חומרים מצוירים כמו בקלאסי, בצבעי המשוריין (כחול-כהה וכחול) + קו מתאר
            const P = { CL_Chassis: 0x3b3a30, CL_Rubber: 0x3a3028, CL_RimStar: 0x8a7a50, CL_RimDark: 0x1c1a16, CL_RimLip: 0x4a4438,
                CL_ArmSteel: 0x9aa0a6, CL_FrameDark: 0x2c2a24, CL_Coil: 0xc27a3a, AR_Olive: 0x7d8a52, AR_OliveDk: 0x5a6438,
                AR_Metal: 0x5c626a, AR_Copper: 0xc27a3a, AR_Dark: 0x15171c };
            const hasCol = !!(body.getObjectByProperty('type', 'Mesh') || body).geometry?.attributes.color;
            const OUT = { AR_Olive: 1, AR_Metal: 1, AR_Copper: 1, CL_Chassis: 1 };
            const outl = [];
            root.traverse(o => {
                if (!o.isMesh) return;
                const n = o.material.name;
                if (!mats[n]) {
                    if (n === 'AR_Glow') mats[n] = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8fe8ff).convertSRGBToLinear(), toneMapped: false });
                    else if (n === 'CL_Shine') mats[n] = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, depthWrite: false });
                    else if (n === 'CL_Hole') mats[n] = new THREE.MeshBasicMaterial({ color: 0x080706 });
                    else { mats[n] = paintMaterial(P[n] != null ? P[n] : 0x46526c); if (hasCol) mats[n].vertexColors = true; }
                }
                o.material = mats[n];
                o.castShadow = !/AR_Dark|AR_Glow|CL_Shine/.test(n); o.receiveShadow = false;
                if (OUT[n]) outl.push(o);
            });
            outl.forEach(o => { const ol = new THREE.Mesh(o.geometry, _toonOutlineMat); ol.castShadow = false; ol.userData.keep = true; o.add(ol); });
        } else
        root.traverse(o => {
            if (!o.isMesh) return;
            let m = o.material;
            if (!mats[m.name]) {
                if (m.name === 'AR_Glow') m = new THREE.MeshBasicMaterial({ color: 0xc8ecff });   // פסי האור: בהירים בלי תאורה
                else if (/^CL_Rim/.test(m.name)) { m.envMap = null; m.metalness = Math.min(m.metalness, 0.35); m.roughness = Math.max(m.roughness, 0.72); }   // חישוקים מט, בלי זוהר
                else { m.envMap = studioEnv; m.envMapIntensity = m.name === 'AR_Blue' || m.name === 'CL_Ring' ? 0.6 : m.name === 'AR_Slate' ? 0.22 : 0.4; }
                mats[m.name] = m;
            }
            o.material = mats[m.name];
            if (/^CL_(Rubber|Rim)/.test(m.name) && !m.userData.gndDark) { m.userData.gndDark = true; darkenNearGround(m); }
                if (!/Glass|Hole/.test(m.name)) /Rubber|Rim/.test(m.name) ? addGrime(m, 0.75, 0.22) : addGrime(m, 1, 0.6);   // גם בגלגלים של המשוריין
            // פרטים קטנים (ברגים, פסי אור) לא מטילים צל; שום חלק לא מקבל צל של חלק אחר (מרצד בתנועה)
            o.castShadow = !(m.name === 'AR_Rivet' || m.name === 'AR_Glow');
            o.receiveShadow = false;
        });
        // גוף: בתוך מתקן המתלים, באותו מקום בדיוק כמו גוף הקלאסי
        body.position.set(0, -BODY_PIVOT_Y, 0);
        body.visible = false;
        bodyRig.add(body);
        armored.body = body;
        // קנים: בתוך מכלול הרתיעה, באותו מקום כמו קני הקלאסי (הרתיעה שלהם כלפי מטה, לתוך התושבת)
        if (classicParts.barrels) bars.position.copy(classicParts.barrels.position);
        bars.visible = false;
        barrelAssembly.add(bars);
        armored.barrels = bars; armored.barrelsY = bars.position.y;
        // כיסויי הגלגלים: מחוברים לעמודי הגלגלים (לא קופצים עם הגוף)
        root.children.slice().forEach(o => {
            if (!/^CL_SusFender_/.test(o.name)) return;
            o.visible = false;
            cannonGroup.add(o);
            armored.fenders.push(o);
        });
        // חלקים משותפים: אותה צורה, צבע אחר
        cannonGroup.traverse(o => {
            if (!o.isMesh || !o.userData.glbMat) return;
            const am = mats[o.userData.glbMat];
            if (am && o.parent !== bars && o !== body && !armored.fenders.includes(o)) armored.swaps.push({ mesh: o, classic: o.material, armored: am });
        });
        armored.ready = true;
        applyArmoredLook(activeCannon === 'armored');
        applyMapEnv();
        window.__armoredGlb = true;
    }
    // ==========================================
    // מגע עם הקרקע: בלי זה הגלגלים נראים מרחפים מעל הטפט
    // 1) צל מגע: כתם כהה קטן ורך מתחת לכל צמיג (לא הכתם העגול הגדול שהוסר - רק בנקודת המגע).
    // 2) החלק התחתון של הצמיג כהה יותר, כי הקרקע מסתירה ממנו את האור.
    // ==========================================
    const contactShadows = [];
    function addContactShadows() {
        const c = document.createElement('canvas'); c.width = c.height = 64;
        const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, 'rgba(18,10,3,0.95)'); gr.addColorStop(0.35, 'rgba(18,10,3,0.75)'); gr.addColorStop(0.7, 'rgba(18,10,3,0.3)'); gr.addColorStop(1, 'rgba(18,10,3,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
        const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
        const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
        [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => {
            const m = new THREE.Mesh(geo, mat);
            m.scale.set(1.3, 1, 1.15);
            m.renderOrder = -10;
            m.userData = { keep: true, x: sx * 1.74, z: sz * 0.72 + 0.1 };   // קצת לכיוון המצלמה, כדי שיבלוט מתחת לצמיג
            cannonGroup.add(m); contactShadows.push(m);
        });
        updateContactShadows();
    }
    function updateContactShadows() {
        if (!contactShadows.length) return;
        const s = cannonGroup.scale.y || 1, show = activeCannon !== 'hover';
        contactShadows.forEach(m => {
            m.visible = show;
            m.position.set(m.userData.x, (0.006 - cannonGroup.position.y) / s, m.userData.z);
        });
    }
    function darkenNearGround(m) {   // רק לחומרים פשוטים של הגלגל (בלי שיידר מיוחד משלהם)
        m.onBeforeCompile = sh => {
            sh.vertexShader = 'varying vec3 vGW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
            sh.fragmentShader = 'varying vec3 vGW;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb *= mix(0.35, 1.0, smoothstep(0.0, 0.42, vGW.y));\n#include <tonemapping_fragment>');
        };
        m.needsUpdate = true;
    }
    // ==========================================
    // סגנון קרטון לתותח הקלאסי (מתאים למפות המצוירות)
    // ==========================================
    const CLASSIC_TOON = CLASSIC_TOON_ON;
    const TOON_PAL = {
        steel: 0x9aa2a8, steelLite: 0xc2c8cc, groove: 0x2a1a0e, chassis: 0x34383e, glass: 0x1f4f66, ring: 0xc8ccd0,
        barrel: 0xb0b7bd, barrelDk: 0x4d5560, rubber: 0x2c2b2e, rimStar: 0x9aa0a6, rimDark: 0x1c1d20, rimLip: 0x3a3c40,
        arm: 0x8e969d, frame: 0x30343a, coil: 0x26292e
    };
    // חומר 'מצויר': תאורה רכה בסגנון הטפט - אור שמיים/קרקע מהתמונה, שמש חמה מאחור שעוטפת את הצד המואר,
    // הילה חמה בקצוות שפונים לשמש (כמו האור האחורי בציור) והצללה אפויה מ-Blender. חישוב אחד פשוט לכל פיקסל.
    const PAINT_U = {
        sunDir: { value: new THREE.Vector3(-0.3, 0.7, -0.6).normalize() }, sunCol: { value: new THREE.Color(0xffd7a0) },
        sky: cannonTint.sky, ground: cannonTint.ground, rimCol: { value: new THREE.Color(0xffc070) },
        P: { value: new THREE.Vector4(0.62, 0.55, 0.85, 1.0) }   // עוצמות: שמיים, שמש, הילה, כללי
    };
    function updatePaintUniforms() {
        PAINT_U.sunDir.value.copy(sunLight.position).normalize();
        PAINT_U.sunCol.value.copy(sunLight.color);
        PAINT_U.rimCol.value.copy(cannonTint.rim.value);
    }
    function paintMaterial(hex, opts) {
        const m = new THREE.ShaderMaterial({
            uniforms: Object.assign({ base: { value: new THREE.Color(hex).convertSRGBToLinear() }, gloss: { value: (opts && opts.gloss) || 0 } }, PAINT_U),
            vertexShader: `
                varying vec3 vN; varying vec3 vW;
                #ifdef USE_COLOR
                varying vec3 vC;
                #endif
                #include <common>
                #include <shadowmap_pars_vertex>
                void main() {
                    #ifdef USE_COLOR
                    vC = color.rgb;
                    #endif
                    vec4 w = modelMatrix * vec4(position, 1.0);
                    vW = w.xyz;
                    vN = normalize(mat3(modelMatrix) * normal);
                    gl_Position = projectionMatrix * viewMatrix * w;
                }`,
            fragmentShader: `
                uniform vec3 base; uniform float gloss; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 sky; uniform vec3 ground; uniform vec3 rimCol; uniform vec4 P;
                varying vec3 vN; varying vec3 vW;
                #ifdef USE_COLOR
                varying vec3 vC;
                #endif
                void main() {
                    vec3 N = normalize(vN);
                    vec3 V = normalize(cameraPosition - vW);
                    float ao = 1.0, edge = 0.0;
                    #ifdef USE_COLOR
                    ao = vC.r; edge = vC.g;
                    #endif
                    // צבע 'מצויר': שינויי גוון עדינים על פני החלק (כמו מכחול), לא צבע אחיד של פלסטיק
                    vec3 q = vW * 2.3;
                    float nz = sin(q.x * 1.7 + sin(q.y * 2.1)) * sin(q.z * 1.9 + sin(q.x * 1.3)) * sin(q.y * 1.5 + q.z * 0.7);
                    vec3 b = base * (1.0 + nz * 0.09);
                    // הצללה 'מצוירת' כמו בטפט: שני גוונים ברורים (אור וצל) עם מעבר קצר, והצל חם-חום ולא שחור
                    float ndl = dot(N, sunDir) + (ao - 1.0) * 0.9;
                    float diff = smoothstep(-0.02, 0.1, ndl);
                    vec3 lit = b * (sky * P.x + sunCol * P.y);
                    vec3 shd = b * mix(ground, sky, 0.45) * 0.78 * vec3(1.0, 0.9, 0.8);
                    float gnd = mix(0.45, 1.0, smoothstep(0.0, 0.42, vW.y));      // קרוב לקרקע = כהה (הקרקע מסתירה את האור), הגלגלים 'יושבים' עליה
                    vec3 col = mix(shd, lit, diff) * mix(0.8, 1.0, ao) * gnd;
                    col = mix(col, col * 1.55 + rimCol * 0.06, edge * smoothstep(0.05, 0.7, N.y) * 0.65);   // קצוות עליונים בהירים, כמו משיכת מכחול
                    float fr = pow(1.0 - max(dot(N, V), 0.0), 2.6);
                    float rimSide = smoothstep(-0.35, 0.45, dot(N, sunDir) + 0.15) * smoothstep(-0.15, 0.45, N.y) * smoothstep(0.15, 0.6, vW.y);   // רק בקצוות העליונים, לא בתחתית
                    col += rimCol * fr * rimSide * P.z * (0.35 + 0.65 * ao);       // הילה חמה בצד של השמש
                    if (gloss > 0.0) { vec3 H = normalize(V + vec3(-0.45, 0.8, 0.4)); col += vec3(1.0) * pow(max(dot(N, H), 0.0), 60.0) * gloss; }
                    gl_FragColor = vec4(col * P.w, 1.0);
                    #include <tonemapping_fragment>
                    #include <encodings_fragment>
                }`,
            vertexColors: false   // נדלק רק כשהקובץ כולל את ההצללה האפויה
        });
        return m;
    }
    let _toonGrad2 = null;
    function toonGradient2() {   // אור וצל בלבד, הצל לא כהה מדי (כמו בציור)
        if (_toonGrad2) return _toonGrad2;
        _toonGrad2 = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 255, 255, 255, 255]), 2, 1, THREE.RGBAFormat);
        _toonGrad2.minFilter = _toonGrad2.magFilter = THREE.NearestFilter; _toonGrad2.generateMipmaps = false; _toonGrad2.needsUpdate = true;
        return _toonGrad2;
    }
    let _toonGrad = null;
    function toonGradient() {   // 3 גוונים: צל, ביניים, אור (גבולות חדים כמו בציור)
        if (_toonGrad) return _toonGrad;
        const d = new Uint8Array([64, 64, 64, 255, 140, 140, 140, 255, 220, 220, 220, 255]);
        _toonGrad = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
        _toonGrad.minFilter = _toonGrad.magFilter = THREE.NearestFilter;
        _toonGrad.generateMipmaps = false; _toonGrad.needsUpdate = true;
        return _toonGrad;
    }
    // קו מתאר: עותק של החלק, מנופח קצת החוצה ומצויר רק מאחור בצבע חום-כהה (טכניקה זולה וקלאסית).
    // רק על החלקים הגדולים - לא על פרטים קטנים ולא על החישוקים, כדי שלא יהיו קווים פנימיים צפופים.
    const TOON_OUTLINE_PARTS = { CL_Steel: 1, CL_Chassis: 1, CL_Glass: 1, CL_Ring: 1, CL_Barrel: 1, CL_BarrelDk: 1, CL_Rubber: 1, CL_ArmSteel: 1, CL_FrameDark: 1 };
    const toonOutlines = [];
    let _toonOutlineMat = null;
    function addToonOutlines(group) {
        if (!_toonOutlineMat) {
            _toonOutlineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x24160a).convertSRGBToLinear(), side: THREE.BackSide });
            _toonOutlineMat.onBeforeCompile = sh => {
                sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normal * 0.02;');
            };
        }
        const list = [];
        group.traverse(o => { if (o.isMesh && TOON_OUTLINE_PARTS[o.userData.glbMat] && !o.userData.toonOutlined) list.push(o); });
        list.forEach(o => {
            o.userData.toonOutlined = true;
            const ol = new THREE.Mesh(o.geometry, _toonOutlineMat);
            ol.castShadow = ol.receiveShadow = false;
            ol.userData.keep = true;
            o.add(ol); toonOutlines.push(ol);
        });
    }
    // לכלוך ואבק על התותח: חלק תחתון (גלגלים, שלדה) מאובק בצבע האדמה של המפה, וכתמים דקים למעלה.
    // מחושב בשיידר בלי טקסטורה - כמעט בחינם. הצבע מתעדכן לבד עם המפה (אותו צבע של אבק הגלגלים).
    function addGrime(m, strength, tone) {
        if (!m || !m.isMeshStandardMaterial || m.userData.grime) return;
        m.userData.grime = true;
        const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey, k = (strength || 1).toFixed(2), tn = (tone || 0.6).toFixed(2);
        m.onBeforeCompile = function (sh, r) {
            if (prev) prev.call(this, sh, r);
            sh.uniforms.grimeCol = dust.color;
            sh.vertexShader = 'varying vec3 vGrW; varying vec3 vGrL;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vGrW = (modelMatrix * vec4(transformed, 1.0)).xyz; vGrL = transformed;');
            sh.fragmentShader = 'uniform vec3 grimeCol; varying vec3 vGrW; varying vec3 vGrL;\n'
                + 'float grH(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n'
                + 'float grN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);\n'
                + ' return mix(mix(mix(grH(i), grH(i + vec3(1,0,0)), f.x), mix(grH(i + vec3(0,1,0)), grH(i + vec3(1,1,0)), f.x), f.y),\n'
                + '            mix(mix(grH(i + vec3(0,0,1)), grH(i + vec3(1,0,1)), f.x), mix(grH(i + vec3(0,1,1)), grH(i + vec3(1,1,1)), f.x), f.y), f.z); }\n'
                + sh.fragmentShader
                .replace('void main() {', 'void main() {\n float grNs = grN(vGrL * 3.2) * 0.65 + grN(vGrL * 10.0) * 0.35;\n'
                    + ' float grA = clamp(((1.0 - smoothstep(0.05, 1.0, vGrW.y)) * (0.3 + grNs * 0.85) + smoothstep(0.58, 0.85, grNs) * 0.16 + 0.04) * ' + k + ', 0.0, 0.72);')
                .replace('#include <color_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, grimeCol * ' + tn + ', grA);\n#include <color_fragment>')
                .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 1.0, grA);')
                .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 0.0, grA);');
        };
        m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : '') + '|grime' + k + tn + '|' + (prev ? prev.toString() : '');
        m.needsUpdate = true;
    }
    let classicGlbActive = false;
    function applyClassicGlb(gltf) {
        idleRedraw(30);
        const root = gltf.scene;
        const glbBody = root.getObjectByName('CL_Body'), glbBarrels = root.getObjectByName('CL_Barrels');
        const glbWheel = root.getObjectByName('CL_Wheel_FL'), glbArm = root.getObjectByName('CL_ArmUnit');
        if (!glbBody || !glbBarrels || !glbWheel || !glbArm) return;
        // חומרים: משתמשים בחומרים של המשחק (אותה תאורת שקיעה והשתקפות) לפי שם החומר מ-Blender
        const steel = classicGlbMat(bodyMetalMat, 0x3a4c70, { metalness: 0.55, roughness: 0.40, envMapIntensity: 0.45, clearcoat: 0 }, true);   // פלדה אפורה-כסופה כמו בתמונה
        const mats = {
            CL_Steel: steel,
            // פרטים דקים שמונחים על פני הגוף (חריצים, ידיות): polygonOffset מצייר אותם תמיד מעל הגוף,
            // גם בטלפונים עם דיוק עומק נמוך - בלי זה הם 'נלחמים' בגוף ומהבהבים
            CL_SteelLite: classicGlbMat(bodyMetalMat, 0x5a6c90, { metalness: 0.55, roughness: 0.35, envMapIntensity: 0.5, clearcoat: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }, true),
            CL_Groove: classicGlbMat(darkMetalMat, null, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }),
            CL_Chassis: darkMetalMat,
            CL_Glass: classicGlbMat(turBlueMat, 0x050a12, { envMapIntensity: 0.9, roughness: 0.2 }),   // ברק רחב מעט יותר: נקודות אור זעירות מנצנצות בטלפון
            CL_Ring: classicGlbMat(turMetalMat, 0x8e9cb8, { roughness: 0.22 }),
            CL_Barrel: classicGlbMat(turMetalMat, 0x7486a6),
            CL_BarrelDk: classicGlbMat(turMetalMat, 0x404a5e),
            CL_Hole: hubDarkMat,
            CL_Rubber: new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.95, metalness: 0.0 }),   // גומי אפור-כהה מט
            // חישוקים מט, בלי זוהר: בלי אור קצה ובלי השתקפות חזקה (רק בגלגלים)
            CL_RimStar: new THREE.MeshStandardMaterial({ color: 0x3e444b, metalness: 0.35, roughness: 0.72 }),
            CL_RimDark: new THREE.MeshStandardMaterial({ color: 0x0b0d0f, metalness: 0.3, roughness: 0.8 }),
            CL_RimLip: new THREE.MeshStandardMaterial({ color: 0x14171b, metalness: 0.3, roughness: 0.8 }),
            CL_ArmSteel: classicGlbMat(suspensionMetalMat, 0x4a5a78, { roughness: 0.38 }, true),
            CL_FrameDark: classicGlbMat(suspensionDarkMetalMat, 0x1a1f27, null, true),
            CL_Coil: suspensionRubberMat
        };
        // ---- סגנון קרטון: 3 גווני הצללה בלבד, צבעים חמים, הבהקים מצוירים (CL_Shine) וקו מתאר חיצוני.
        // זול יותר מהמתכת המבריקה (בלי השתקפויות), כדי שהתותח ייראה כאילו צויר יחד עם המפה.
        if (CLASSIC_TOON) {
            const tone = (hex, opts) => paintMaterial(hex, opts);
            Object.assign(mats, {
                CL_Steel: tone(TOON_PAL.steel), CL_SteelLite: tone(TOON_PAL.steelLite), CL_Groove: tone(TOON_PAL.groove),
                CL_Chassis: tone(TOON_PAL.chassis), CL_Glass: tone(TOON_PAL.glass, { gloss: 0.22 }), CL_Ring: tone(TOON_PAL.ring),
                CL_Barrel: tone(TOON_PAL.barrel), CL_BarrelDk: tone(TOON_PAL.barrelDk), CL_Hole: new THREE.MeshBasicMaterial({ color: 0x080706 }),
                CL_Rubber: tone(TOON_PAL.rubber), CL_RimStar: tone(TOON_PAL.rimStar), CL_RimDark: tone(TOON_PAL.rimDark), CL_RimLip: tone(TOON_PAL.rimLip),
                CL_ArmSteel: tone(TOON_PAL.arm), CL_FrameDark: tone(TOON_PAL.frame), CL_Coil: tone(TOON_PAL.coil),
                CL_Shine: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, depthWrite: false })
            });
        }
        // הצללה 'אפויה' מ-Blender (צבע לכל נקודה במודל): חריצים ופינות כהים יותר, כמו ברינדור של Blender.
        // מחושב מראש, אז בזמן המשחק זה כמעט בחינם. רק אם הקובץ באמת כולל את ההצללה (אחרת הכל היה יוצא שחור)
        if (glbBody.geometry && glbBody.geometry.attributes.color) {
            Object.keys(mats).forEach(k => {
                if (k === 'CL_Shine') return;
                let m = mats[k];
                if (m === darkMetalMat || m === hubDarkMat || m === suspensionRubberMat) {   // חומרים משותפים עם חלקים אחרים: עותק
                    const c = m.clone();
                    c.onBeforeCompile = m.onBeforeCompile; c.extensions = Object.assign({}, m.extensions);
                    if (m.customProgramCacheKey) c.customProgramCacheKey = m.customProgramCacheKey;
                    mats[k] = m = c;
                }
                m.vertexColors = true; m.needsUpdate = true;
            });
        }
        root.traverse(o => {
            if (!o.isMesh) return;
            const nm = o.material && o.material.name;
            o.userData.glbMat = nm;
            if (mats[nm]) { o.material.dispose(); o.material = mats[nm]; }
            // פרטים דקים לא מטילים צל (צל של חריץ ברוחב 2 מ"מ על הגוף מרצד כשהתותח זז)
            const detail = nm === 'CL_Groove' || nm === 'CL_SteelLite' || nm === 'CL_Hole' || nm === 'CL_Shine';
            o.castShadow = !detail;
            // התותח לא מקבל צל ממפת הצללים: צל של חלק אחד על חלק אחר (קנים על הכיפה, זרועות על הגוף)
            // 'זוחל' ומרצד כשהתותח זז, כי מפת הצללים גסה מהפרטים. הצל של התותח על הקרקע נשאר.
            o.receiveShadow = false;
        });
        // ---- גוף + כיפה + טבעת: מחליפים את חלקי הקוד בתוך מתקן המתלים (הגוף ממשיך לצלול ולהיטות)
        classicCodeBodyParts.forEach(part => {
            bodyRig.remove(part);
            const k = classicBodyParts.indexOf(part);
            if (k >= 0) classicBodyParts.splice(k, 1);
        });
        glbBody.position.set(0, -BODY_PIVOT_Y, 0);
        bodyRig.add(glbBody);
        classicParts.body = glbBody;
        classicBodyParts.push(glbBody);
        // ---- קנים: בתוך מכלול הרתיעה, באותו מקום בדיוק
        barrelAssembly.remove(barrelMesh);
        glbBarrels.position.set(-barrelAssembly.position.x, -barrelAssembly.position.y - BODY_PIVOT_Y, -barrelAssembly.position.z);
        barrelAssembly.add(glbBarrels);
        classicParts.barrels = glbBarrels;
        // ---- גלגלים: הגלגל מ-Blender נכנס לקבוצת הצמיג של כל גלגל (ממשיך להסתובב)
        wheelOuter_smooth.forEach(sw => {
            sw.tire.children.slice().forEach(c => sw.tire.remove(c));
            const w = glbWheel.clone();
            w.position.set(0, 0, 0);
            sw.tire.add(w);
            sw.extra.forEach(m => { if (m.parent) m.parent.remove(m); });
            sw.extra = [];
        });
        // ---- המתלה הקלאסי הישן יוצא לגמרי (גם מהחישוב בכל פריים)
        const drop = m => { if (m && m.parent) m.parent.remove(m); };
        suspensionLinks.forEach(L => drop(L.mesh)); suspensionLinks.length = 0;
        suspensionSprings.forEach(K => drop(K.group)); suspensionSprings.length = 0;
        suspensionJoints.forEach(J => drop(J.mesh)); suspensionJoints.length = 0;
        suspensionOuterParts.forEach(P => drop(P.mesh)); suspensionOuterParts.length = 0;
        centralFrameParts.forEach(drop); centralFrameParts.length = 0;
        // ---- המתלה החדש מ-Blender:
        // עמודי הגלגל + בולמים וקפיצים: צמודים לגלגלים (לא זזים עם הגוף)
        root.children.slice().forEach(o => {
            if (!/^CL_Sus(Frame|Spring)_/.test(o.name)) return;
            cannonGroup.add(o);
            centralFrameParts.push(o);
        });
        // זרועות: קורה אחת מ-Blender לכל זרוע, נמתחת בין הגוף (זז) לעמוד הגלגל (קבוע) - אותן נקודות בדיוק כמו במודל
        const ARM_Z = 0.27, KX = 1.68;
        const armMat = mats.CL_ArmSteel;
        [-1, 1].forEach(sd => [1, -1].forEach(zs => {
            const z = zs * ARM_Z;
            [[new THREE.Vector3(sd * 0.80, 0.56, z), new THREE.Vector3(sd * KX, WHEEL_Y - 0.06, z), 0.19, 0.135],
             [new THREE.Vector3(sd * 1.00, 0.86, z), new THREE.Vector3(sd * KX, WHEEL_Y + 0.32, z), 0.165, 0.125]].forEach(([a, b, w, d]) => {
                const len0 = a.distanceTo(b);
                const g = glbArm.geometry.clone();
                g.scale(w, len0, d);
                const mesh = new THREE.Mesh(g, armMat);
                mesh.position.copy(a).add(b).multiplyScalar(0.5);
                mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(b, a).normalize());
                mesh.castShadow = true; mesh.receiveShadow = false; mesh.userData.glbMat = 'CL_ArmSteel';
                cannonGroup.add(mesh);
                suspensionLinks.push({ mesh, a, b, aSprung: true, bSprung: false, len0 });
            });
        }));
        if (!CLASSIC_TOON) ['CL_Rubber', 'CL_RimStar', 'CL_RimDark', 'CL_RimLip'].forEach(k => darkenNearGround(mats[k]));
        if (!CLASSIC_TOON) Object.keys(mats).forEach(k => { if (k !== 'CL_Glass' && k !== 'CL_Hole') /Rubber|Rim/.test(k) ? addGrime(mats[k], 0.75, 0.22) : addGrime(mats[k], 1, 0.6); });   // אבק ולכלוך
        addContactShadows();
        if (CLASSIC_TOON) addToonOutlines(cannonGroup);
        classicGlbActive = true;
        suspensionMotion.rest = false;
        window.__classicGlb = true;
        applyMapEnv();
        if (activeCannon !== 'classic') { leaveSoloLook(); setActiveCannon(activeCannon); }
        new THREE.GLTFLoader().load(ARMORED_GLB, applyArmoredGlb, undefined, e => console.warn('armored-cannon.glb not loaded', e));
    }
    if (typeof THREE.GLTFLoader !== 'undefined') {
        new THREE.GLTFLoader().load(CLASSIC_GLB, applyClassicGlb, undefined, e => console.warn('classic-cannon.glb not loaded', e));
    }

    function setActiveCannon(type) {
        idleRedraw(30);
        leaveSoloLook();
        activeCannon = type === 'armored' && armoredCannonOwned ? 'armored' : (type === 'hover' && hoverCannonOwned ? 'hover' : 'classic');
        cannonLook = activeCannon;
        applyArmoredLook(activeCannon === 'armored');
        if (activeCannon === 'hover') enterSoloLook([hoverRig, hoverGlow, hoverRing, hoverRing2]);
        else updateWallpaperBlob();
        localStorage.setItem('bb3d_active_cannon', activeCannon);
    }

    setActiveCannon(activeCannon);

   cannonGroup.scale.setScalar(
        CANNON_SCALE
    );

    scene.add(
        cannonGroup
    );

    addCannonLighting(selectedMap === 'sand' ? 'desert' : selectedMap);

    // צל רך מתחת לתותח - חלק מהקרקע, לא פלטפורמה.
    const cannonShadow = new THREE.Mesh(
        new THREE.CircleGeometry(
            1.45,
            32
        ),
        new THREE.MeshBasicMaterial({
            color: 0x1f2937,
            transparent: true,
            opacity: 0.22,
            depthWrite: false,
            polygonOffset: true,       // מושך את הצל קדימה בעומק: לא נלחם בקרקע (z-fighting)
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2
        })
    );

    cannonShadow.rotation.x =
        -Math.PI / 2;

    cannonShadow.position.y =
        0.024;   // מעל פני הקרקע (0.018) ומתחת לתחתית הגלגלים (~0.028)

    cannonShadow.scale.set(
        1.18,
        0.76,
        1
    );

    cannonShadow.renderOrder = 1;   // תמיד אחרי הקרקע
    scene.add(
        cannonShadow
    );

    const cannonShadowSoft = new THREE.Mesh(
        new THREE.CircleGeometry(
            1.0,
            26
        ),
        new THREE.MeshBasicMaterial({
            color: 0x0f172a,
            transparent: true,
            opacity: 0.10,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3
        })
    );

    cannonShadowSoft.rotation.x =
        -Math.PI / 2;

    cannonShadowSoft.position.y =
        0.027;

    cannonShadowSoft.scale.set(
        1.10,
        0.58,
        1
    );

    cannonShadowSoft.renderOrder = 2;
    scene.add(
        cannonShadowSoft
    );
    cannonShadow.visible = cannonShadowSoft.visible = false;   // כתמי הצל העגולים כבויים - הצל האמיתי של השמש מספיק

    // ==========================================
    // 5. משתני משחק
    // ==========================================
    // ==========================================
    let isGameStarted = false;
    let isPaused = false;
    let isGameOver = false;

    let score = 0;
    let coins = parseInt(localStorage.getItem('bb3d_coins')) || 0;
    let bestScore = parseInt(localStorage.getItem('bb3d_best')) || 0;
    let level = 1;
    let playerHp = 100;
    let maxHp = 100;

    let firePowerLvl = parseInt(localStorage.getItem('bb3d_upg_power')) || 1;
    let fireRateLvl = parseInt(localStorage.getItem('bb3d_upg_rate')) || 1;

    // מצב בדיקה: כוח אש וקצב אש קבועים על 1, כדי לראות את התנהגות היריות בלי השפעת השדרוגים.
    // רמות השדרוגים נשמרות ולא נפגעות (רק אין להן השפעה על היריות). כדי לחזור לרגיל: false.
    const FIXED_FIRE_STATS = true;
    let firePower = FIXED_FIRE_STATS ? 1 : firePowerLvl;
    let fireRate = FIXED_FIRE_STATS ? 1 : 1 + (fireRateLvl - 1) * 0.25;

    let bullets = [];
    let rocks = [];
    let droppedCoins = [];

    let lastShotTime = 0;
    let targetX = 0;

    let cannonRecoil = 0;
    // גובה התותח נגזר מגיאומטריית הגלגל: תחתית הגלגל (מקומית) = -TIRE_GROUND_DROP, בקנה המידה החי של התותח.
    // כך הגלגלים נוגעים בקרקע (פני השטח y=0.018) ולא שוקעים בה.
    const GROUND_SURFACE_Y = 0.018;
    function getCannonBaseY() {
        return GROUND_SURFACE_Y + TIRE_GROUND_DROP * CANNON_SCALE + 0.01;
    }
    cannonGroup.userData.previousWheelX = cannonGroup.position.x;
    const effects = [];
    const tempVec3 = new THREE.Vector3();

    // ==========================================
    // 6. אלמנטים של UI ועדכון החנות במסך הפתיחה
    // ==========================================
    const coinsValEl = document.getElementById('coins-val');
    const scoreValEl = document.getElementById('score-val');
    const hpTextEl = document.getElementById('hp-text');
    const hpBarEl = document.getElementById('hp-bar');
    const levelTextEl = document.getElementById('level-text');

    const splashScreen = document.getElementById('splash-screen');

    // פתיח: תמונת הפתיחה מוצגת לבדה INTRO_ONLY_MS, ואז נכנס כרטיס התפריט.
    // הספירה מתחילה אחרי שהתמונה נטענה (עם גיבוי למקרה של טעינה איטית).
    const INTRO_ONLY_MS = 2000;
    if (splashScreen) {
        let introTimerStarted = false;
        const startIntroTimer = () => {
            if (introTimerStarted) return;
            introTimerStarted = true;
            setTimeout(() => splashScreen.classList.remove('intro-only'), INTRO_ONLY_MS);
        };
        const introImg = new Image();
        introImg.onload = introImg.onerror = startIntroTimer;
        introImg.src = 'blast-royale-splash.jpg';
        setTimeout(startIntroTimer, 1500);
    }
    const startBtn = document.getElementById('start-btn');
    const startCoinsEl = document.getElementById('start-coins');
    const startBestScoreEl = document.getElementById('start-best-score');

    const buyPowerBtn = document.getElementById('buy-power-btn');
    const buyRateBtn = document.getElementById('buy-rate-btn');

    const mapButtons = Array.from(document.querySelectorAll('[data-map-id]'));
    mapButtons.forEach(btn => {
        if (!MAPS[btn.dataset.mapId]) btn.remove();
    });
    const mapCards = mapButtons.filter(btn => MAPS[btn.dataset.mapId]);

    // ==========================================
    // נשקים (נפרד מהתותח): Standard / Water (מזהה פנימי 'rocket') / Lightning / Laser
    // המחירים כאן - אפשר לשנות. הנשק שנבחר נשמר בין משחקים.
    // ==========================================
    const WEAPONS = {
        standard:  { name: 'Standard',  price: 0 },
        rocket:    { name: 'Water',     price: 0 },
        lightning: { name: 'Lightning', price: 0 },
        laser:     { name: 'Laser',     price: 0 }
    };
    // כל הנשקים בחינם: כולם בבעלות מההתחלה
    let ownedWeapons = Object.keys(WEAPONS);
    try {
        const savedWeapons = JSON.parse(localStorage.getItem('bb3d_weapons_owned') || '[]');
        if (Array.isArray(savedWeapons)) savedWeapons.forEach(id => { if (WEAPONS[id] && !ownedWeapons.includes(id)) ownedWeapons.push(id); });
    } catch (e) { /* ignore */ }
    let activeWeapon = localStorage.getItem('bb3d_active_weapon') || 'standard';
    if (!WEAPONS[activeWeapon] || !ownedWeapons.includes(activeWeapon)) activeWeapon = 'standard';
    const weaponButtons = Array.from(document.querySelectorAll('[data-weapon-id]'));

    function updateWeaponTiles() {
        weaponButtons.forEach(btn => {
            const id = btn.dataset.weaponId;
            const w = WEAPONS[id];
            if (!w) return;
            const owned = ownedWeapons.includes(id);
            const selected = activeWeapon === id;
            btn.classList.toggle('selected', selected);
            btn.classList.toggle('owned', owned);
            btn.disabled = !owned && coins < w.price;
            const action = btn.querySelector('.map-action');
            if (action) action.innerText = selected ? 'Selected' : owned ? 'Select' : `${w.price} C`;
        });
    }

    weaponButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.weaponId;
            const w = WEAPONS[id];
            if (!w) return;
            if (!ownedWeapons.includes(id)) {
                if (coins < w.price) return;
                coins -= w.price;
                ownedWeapons.push(id);
                localStorage.setItem('bb3d_coins', coins);
                localStorage.setItem('bb3d_weapons_owned', JSON.stringify(ownedWeapons));
            }
            activeWeapon = id;
            localStorage.setItem('bb3d_active_weapon', activeWeapon);
            updateUI();
        });
    });

    // ==========================================
    // כפתור "Level Up" הירוק בזמן המשחק: רמה אחת משדרגת גם עוצמת ירייה וגם קצב אש
    // מחיר = מה שהיו עולים שני השדרוגים הרגילים יחד.
    // ==========================================
    let levelUpUI = null;   // נבנה בהמשך (ליד כפתור העצירה)
    let levelUpActive = false;   // true בזמן ההמתנה לפני תחילת הריצה (שם הכפתור יכול להופיע)
    let awaitingStart = false;   // תחילת ריצה: המשחק מחכה ללחיצה על המסך או על כפתור השדרוג
    let startHintEl = null;
    function beginRun() {
        if (!awaitingStart) return;
        awaitingStart = false;
        setLevelUpVisible(false);
        lastShotTime = 0;
        startNextWave();
    }
    function cannonLevelCost() { return firePowerLvl * 50 + fireRateLvl * 60; }
    function cannonLevelNumber() { return Math.floor((firePowerLvl + fireRateLvl) / 2); }
    function refreshLevelUpBtn() {
        if (!levelUpUI) return;
        const cost = cannonLevelCost();
        levelUpUI.lvl.textContent = cannonLevelNumber();
        levelUpUI.cost.textContent = cost.toLocaleString('en-US');
        const can = coins >= cost;
        levelUpUI.btn.classList.toggle('can', can);
        levelUpUI.btn.disabled = !can;
        // הכפתור מופיע רק כשהמשחק רץ וגם יש מספיק מטבעות לשדרוג (נעלם כשאין).
        levelUpUI.wrap.style.display = (levelUpActive && can) ? 'flex' : 'none';
    }
    function setLevelUpVisible(on) {
        levelUpActive = on;
        refreshLevelUpBtn();
        if (startHintEl) startHintEl.style.display = on ? 'block' : 'none';
    }


    // ==========================================
    // INVENTORY: מסך אחד לתותחים ולנשקים (כרטיסים + חלון פרטים עם קנייה / הצטיידות)
    // ==========================================
    let invUI = null;          // נבנה בהמשך
    let invOpenKey = null;     // הכרטיס שפתוח כרגע בחלון הפרטים, למשל 'weapon:rocket'
    const INV_ITEMS = [
        { kind: 'cannon', id: 'classic', name: 'Classic', icon: '⚙️', color: '#facc15', tag: 'CANNON',
          desc: 'The reliable twin-barrel cannon. Balanced, steady and easy to control.' },
        { kind: 'cannon', id: 'armored', name: 'Armored Cannon', icon: '🛡️', color: '#4f7cff', tag: 'CANNON',
          desc: 'The classic rover in black and blue battle armor: riveted plates, an armored dome and long twin guns on a heavy mount.' },
        { kind: 'cannon', id: 'hover', name: 'Hover Cannon', icon: '🛸', color: '#4ff0d8', tag: 'CANNON',
          desc: 'An alien flying saucer that glides above the sand on a cushion of green light. No wheels, no friction, pure speed.' },
        { kind: 'weapon', id: 'standard', name: 'Standard', icon: '🔫', color: '#fbbf24', tag: 'WEAPON',
          desc: 'Twin golden shots. Dependable damage at a steady rate.',
          stars: ['+20% damage', 'Fan shots: 2 extra angled bullets', '+25% damage', 'Wide fan: 4 extra angled bullets'] },
        { kind: 'weapon', id: 'rocket', name: 'Water', icon: '💧', color: '#38bdf8', tag: 'WEAPON',
          desc: 'Glowing water particles that splash on impact and soak every rock around the hit.',
          stars: ['+20% splash radius', '+25% damage', '+20% splash radius', 'Tidal burst: each splash sets off 4 mini-splashes'] },
        { kind: 'weapon', id: 'lightning', name: 'Lightning', icon: '⚡', color: '#60a5fa', tag: 'WEAPON',
          desc: 'Plasma orbs that arc between nearby rocks. Perfect against crowded waves.',
          stars: ['+1 chain jump', '+25% damage', '+1 chain jump', 'Overcharge: +1 chain jump and +25% damage'] },
        { kind: 'weapon', id: 'laser', name: 'Laser', icon: '<svg viewBox="2 6 62 52" width="1.2em" height="1em" style="display:block"><g transform="rotate(-32 32 34)"><rect x="36" y="25" width="27" height="14" rx="7" fill="#f87171" opacity=".35"/><rect x="36" y="29" width="26" height="6" rx="3" fill="#ef4444"/><rect x="36" y="30.6" width="26" height="2.8" rx="1.4" fill="#fff1f1"/><rect x="6" y="26" width="24" height="13" rx="4" fill="#64748b"/><rect x="8" y="28" width="20" height="3" rx="1.5" fill="#94a3b8"/><rect x="28" y="29" width="9" height="7" rx="2" fill="#475569"/><circle cx="37" cy="32" r="4.2" fill="#fecaca"/><circle cx="37" cy="32" r="2.2" fill="#ef4444"/><rect x="11" y="38" width="9" height="13" rx="3" fill="#475569"/></g></svg>', color: '#f87171', tag: 'WEAPON',
          desc: 'Rapid laser bolts that fly straight through the rocks in their path.',
          stars: ['+20% damage', 'Wider bolts: easier to hit', '+20% damage', 'Double bolts: two bolts per barrel'] }
    ];

    function invItemState(item) {
        if (item.kind === 'cannon') {
            const price = item.id === 'armored' ? ARMORED_CANNON_PRICE : item.id === 'hover' ? HOVER_CANNON_PRICE : 0;
            const owned = item.id === 'armored' ? armoredCannonOwned : item.id === 'hover' ? hoverCannonOwned : true;
            const equipped = activeCannon === item.id || (item.id === 'classic' && activeCannon === 'classic');
            return { owned, equipped, price };
        }
        const w = WEAPONS[item.id];
        return { owned: ownedWeapons.includes(item.id), equipped: activeWeapon === item.id, price: w ? w.price : 0 };
    }

    function selectOrBuyCannon(id) {
        if (id === 'armored') {
            if (!armoredCannonOwned) {
                if (coins < ARMORED_CANNON_PRICE) return;
                coins -= ARMORED_CANNON_PRICE;
                armoredCannonOwned = true;
                localStorage.setItem('bb3d_cannon_armored_owned', '1');
                localStorage.setItem('bb3d_coins', coins);
            }
            setActiveCannon('armored');
        } else if (id === 'hover') {
            if (!hoverCannonOwned) {
                if (coins < HOVER_CANNON_PRICE) return;
                coins -= HOVER_CANNON_PRICE;
                hoverCannonOwned = true;
                localStorage.setItem('bb3d_cannon_hover_owned', '1');
                localStorage.setItem('bb3d_coins', coins);
            }
            setActiveCannon('hover');
        } else {
            setActiveCannon('classic');
        }
        updateUI();
    }

    function selectOrBuyWeapon(id) {
        const w = WEAPONS[id];
        if (!w) return;
        if (!ownedWeapons.includes(id)) {
            if (coins < w.price) return;
            coins -= w.price;
            ownedWeapons.push(id);
            localStorage.setItem('bb3d_coins', coins);
            localStorage.setItem('bb3d_weapons_owned', JSON.stringify(ownedWeapons));
        }
        activeWeapon = id;
        localStorage.setItem('bb3d_active_weapon', activeWeapon);
        updateUI();
    }

    function invAct(item) {
        if (item.kind === 'cannon') selectOrBuyCannon(item.id);
        else selectOrBuyWeapon(item.id);
    }

    // ---- כוכבי נשק: כל נשק שנקנה מתחיל ב-1 כוכב ואפשר לשדרג עד 5 (במטבעות) ----
    const STAR_COSTS = [3000, 8000, 20000, 50000];   // המחיר להגיע לכוכב 2, 3, 4, 5
    let weaponStarsMap = {};
    try {
        const savedStars = JSON.parse(localStorage.getItem('bb3d_weapon_stars') || '{}');
        if (savedStars && typeof savedStars === 'object') weaponStarsMap = savedStars;
    } catch (e) { /* ignore */ }
    let fanToggle = false;

    function getStars(id) { return Math.max(1, Math.min(5, parseInt(weaponStarsMap[id], 10) || 1)); }
    function nextStarCost(id) { const st = getStars(id); return st >= 5 ? null : STAR_COSTS[st - 1]; }
    function upgradeWeaponStar(id) {
        if (!ownedWeapons.includes(id)) return;
        const cost = nextStarCost(id);
        if (cost === null || coins < cost) return;
        coins -= cost;
        weaponStarsMap[id] = getStars(id) + 1;
        localStorage.setItem('bb3d_coins', coins);
        localStorage.setItem('bb3d_weapon_stars', JSON.stringify(weaponStarsMap));
        updateUI();
    }
    // מה כל כוכב נותן (חייב להתאים לטקסטים ב-INV_ITEMS)
    function starDmgMult(id) {
        const st = getStars(id);
        if (id === 'standard') return 1 + (st >= 2 ? 0.20 : 0) + (st >= 4 ? 0.25 : 0);
        if (id === 'rocket') return 1 + (st >= 3 ? 0.25 : 0);
        if (id === 'lightning') return 1 + (st >= 3 ? 0.25 : 0) + (st >= 5 ? 0.25 : 0);
        if (id === 'laser') return 1 + (st >= 2 ? 0.20 : 0) + (st >= 4 ? 0.20 : 0);
        return 1;
    }
    function rocketRadiusMult() { const st = getStars('rocket'); return 1 + (st >= 2 ? 0.20 : 0) + (st >= 4 ? 0.20 : 0); }
    function lightningExtraJumps() { const st = getStars('lightning'); return (st >= 2 ? 1 : 0) + (st >= 4 ? 1 : 0) + (st >= 5 ? 1 : 0); }
    function laserWidthMult() { return getStars('laser') >= 3 ? 1.35 : 1; }
    function laserDoubleBolts() { return getStars('laser') >= 5; }
    function standardFanAngles() {
        const st = getStars('standard');
        if (st >= 5) return [-0.24, -0.12, 0.12, 0.24];
        if (st >= 3) return [-0.14, 0.14];
        return [];
    }

    function refreshInventory() {
        if (!invUI) return;
        invUI.coins.textContent = coins.toLocaleString('en-US');
        invUI.cards.forEach(c => {
            const st = invItemState(c.item);
            c.el.classList.toggle('equipped', st.equipped);
            c.el.classList.toggle('locked', !st.owned);
            c.check.style.display = st.equipped ? 'flex' : 'none';
            c.price.style.display = st.owned ? 'none' : 'inline-flex';
            c.price.textContent = '🪙 ' + st.price.toLocaleString('en-US');
            c.price.classList.toggle('no', !st.owned && coins < st.price);
            if (c.stars) {
                const n = getStars(c.item.id);
                c.stars.innerHTML = st.owned ? '★'.repeat(n) + '<u>' + '★'.repeat(5 - n) + '</u>' : '';
            }
        });
        if (invOpenKey) renderInvDetail();
    }

    function renderInvDetail() {
        if (!invUI || !invOpenKey) return;
        const item = INV_ITEMS.find(i => (i.kind + ':' + i.id) === invOpenKey);
        if (!item) return;
        const st = invItemState(item);
        const d = invUI.detail;
        d.panel.style.setProperty('--c', item.color);
        d.ico.innerHTML = item.icon;
        d.name.textContent = item.name;
        d.tag.textContent = item.tag;
        d.desc.textContent = item.desc;
        d.stats.innerHTML = '';
        const curStars = item.stars ? getStars(item.id) : 0;
        if (item.stars) {
            ['Base weapon'].concat(item.stars).forEach((txt, k) => {
                const level = k + 1;
                const row = document.createElement('div');
                const unlocked = st.owned && level <= curStars;
                row.className = 'inv-star-row' + (unlocked ? ' on' : '') + (st.owned && level === curStars + 1 ? ' next' : '');
                row.innerHTML = '<b>' + level + '★</b><span>' + txt + '</span><em>' + (unlocked ? '✓' : '🔒') + '</em>';
                d.stats.appendChild(row);
            });
        } else if (item.stats) {
            Object.keys(item.stats).forEach(label => {
                const row = document.createElement('div');
                row.className = 'inv-stat';
                let bars = '';
                for (let k = 1; k <= 5; k++) bars += '<i class="' + (k <= item.stats[label] ? 'on' : '') + '"></i>';
                row.innerHTML = '<span>' + label + '</span><div class="inv-bar">' + bars + '</div>';
                d.stats.appendChild(row);
            });
        }
        const u = d.upgrade;
        if (item.stars && st.owned) {
            u.style.display = 'block';
            const cost = nextStarCost(item.id);
            if (cost === null) {
                u.className = 'inv-upgrade max';
                u.textContent = 'MAX LEVEL  ★★★★★';
                u.disabled = true;
            } else {
                const canUp = coins >= cost;
                u.className = 'inv-upgrade' + (canUp ? '' : ' no');
                u.textContent = canUp ? 'UPGRADE  ★' + (curStars + 1) + '  ·  🪙 ' + cost.toLocaleString('en-US')
                                      : 'NEED 🪙 ' + cost.toLocaleString('en-US');
                u.disabled = !canUp;
            }
        } else {
            u.style.display = 'none';
        }
        const a = d.action;
        if (st.equipped) {
            a.className = 'inv-action done';
            a.textContent = 'EQUIPPED ✓';
            a.disabled = true;
        } else if (st.owned) {
            a.className = 'inv-action equip';
            a.textContent = 'EQUIP';
            a.disabled = false;
        } else {
            const can = coins >= st.price;
            a.className = 'inv-action buy';
            a.textContent = can ? 'BUY  ·  🪙 ' + st.price.toLocaleString('en-US') : 'NEED 🪙 ' + st.price.toLocaleString('en-US');
            a.disabled = !can;
        }
    }

    // מצב כרטיס תותח: נבחר / בחר / מחיר (נעול אם אין מספיק מטבעות).
    function updateUI() {
        if (coinsValEl) coinsValEl.innerText = coins;
        if (scoreValEl) scoreValEl.innerText = score;
        if (startCoinsEl) startCoinsEl.innerText = coins;
        if (startBestScoreEl) startBestScoreEl.innerText = bestScore;
        if (hpTextEl) hpTextEl.innerText = `${Math.max(0, playerHp)} / ${maxHp}`;
        if (hpBarEl) hpBarEl.style.width = `${Math.max(0, (playerHp / maxHp) * 100)}%`;
        if (levelTextEl) levelTextEl.innerText = level;   // הכותרת "LEVEL" כבר בכרטיס, אז כאן רק המספר

        // מחירים לשדרוגים
        const powerCost = firePowerLvl * 50;
        const rateCost = fireRateLvl * 60;

        if (buyPowerBtn) {
            buyPowerBtn.innerText = `${powerCost} C`;
            buyPowerBtn.disabled = coins < powerCost;
            const el = document.getElementById('power-lvl-text');
            if (el) el.innerText = `Lvl ${firePowerLvl}`;
        }
        if (buyRateBtn) {
            buyRateBtn.innerText = `${rateCost} C`;
            buyRateBtn.disabled = coins < rateCost;
            const el = document.getElementById('rate-lvl-text');
            if (el) el.innerText = `Lvl ${fireRateLvl}`;
        }
        updateWeaponTiles();
        refreshLevelUpBtn();
        refreshInventory();

        mapCards.forEach(btn => {
            const mapId = btn.dataset.mapId;
            const map = MAPS[mapId];
            if (!map) return;
            const owned = purchasedMaps.includes(mapId);
            const selected = selectedMap === mapId;
            const action = btn.querySelector('.map-action');
            const state = btn.querySelector('.map-state');
            if (action) action.innerText = selected ? 'Selected' : owned ? 'Select' : `${map.price} C`;
            if (state) state.innerText = selected ? 'ACTIVE' : owned ? 'OWNED' : 'LOCKED';
            btn.classList.toggle('selected', selected);
            btn.classList.toggle('owned', owned);
            btn.disabled = !owned && coins < map.price;
        });
    }


    // חנות מפות - הקנייה והשינוי נעשים במסך הפתיחה בלבד.
    mapCards.forEach(btn => {
        btn.addEventListener('click', () => {
            const mapId = btn.dataset.mapId;
            const map = MAPS[mapId];
            if (!map) return;

            const owned = purchasedMaps.includes(mapId);
            if (!owned) {
                if (coins < map.price) return;
                coins -= map.price;
                purchasedMaps.push(mapId);
                localStorage.setItem('bb3d_coins', coins);
                localStorage.setItem('bb3d_purchased_maps', JSON.stringify(purchasedMaps));
            }

            selectedMap = mapId;
            localStorage.setItem('bb3d_map', selectedMap);
            buildMap(selectedMap);
            updateUI();
        });
    });

    // חיבור כפתורי השדרוגים במסך הפתיחה
    if (buyPowerBtn) {
        buyPowerBtn.addEventListener('click', () => {
            const cost = firePowerLvl * 50;
            if (coins >= cost) {
                coins -= cost;
                firePowerLvl++;
                firePower = FIXED_FIRE_STATS ? 1 : firePowerLvl;
                localStorage.setItem('bb3d_coins', coins);
                localStorage.setItem('bb3d_upg_power', firePowerLvl);
                updateUI();
            }
        });
    }

    if (buyRateBtn) {
        buyRateBtn.addEventListener('click', () => {
            const cost = fireRateLvl * 60;
            if (coins >= cost) {
                coins -= cost;
                fireRateLvl++;
                fireRate = FIXED_FIRE_STATS ? 1 : 1 + (fireRateLvl - 1) * 0.25;
                localStorage.setItem('bb3d_coins', coins);
                localStorage.setItem('bb3d_upg_rate', fireRateLvl);
                updateUI();
            }
        });
    }

    updateUI();

    // ==========================================
    // 7. סאונד
    // ==========================================
    let audioCtx = null;
    function getAudioCtx() {
        if (!audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return null;
            audioCtx = new AudioContextClass();
        }
        return audioCtx;
    }

    function playSound(type) {
        return;   // כל צלילי האפקטים (ירייה / פגיעה / מטבע) בוטלו לגמרי. נשארה רק מוזיקת הרקע.
        const ctx = getAudioCtx();
        if (!ctx) return;
        if (ctx.state === 'suspended') ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === 'shoot') {
            osc.frequency.setValueAtTime(320, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.07);
            gain.gain.setValueAtTime(0.05, ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.07);
            osc.start(); osc.stop(ctx.currentTime + 0.07);
        } else if (type === 'hit') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(120, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.06);
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.06);
            osc.start(); osc.stop(ctx.currentTime + 0.06);
        } else if (type === 'coin') {
            osc.frequency.setValueAtTime(850, ctx.currentTime);
            osc.frequency.setValueAtTime(1250, ctx.currentTime + 0.05);
            gain.gain.setValueAtTime(0.07, ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.12);
            osc.start(); osc.stop(ctx.currentTime + 0.12);
        }
    }

    // ==========================================
    // מוזיקת רקע - נוצרת בקוד (בלי קבצים), מתנגנת רק בזמן משחק פעיל:
    // לא בתפריט, לא בעצירה ולא במסך סוף המשחק.
    // ==========================================
    const MUSIC_VOLUME = 0.13;      // עוצמה כללית (0-1)
    const MUSIC_BPM = 128;
    const MUSIC_CHORDS = [
        { root: 45, tones: [57, 60, 64] },   // Am
        { root: 41, tones: [53, 57, 60] },   // F
        { root: 48, tones: [55, 60, 64] },   // C
        { root: 43, tones: [55, 59, 62] }    // G
    ];
    const MUSIC_BASS_STEPS = [0, 2, 3, 6, 8, 10, 11, 14];
    const MUSIC_ARP = [0, 1, 2, 1, 2, 1, 0, 1, 0, 1, 2, 1, 2, 1, 2, 1];
    let musicMaster = null, musicNoise = null, musicTimer = null;
    let musicStep = 0, musicNextTime = 0, musicPlaying = false;

    const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);

    function musicTone(ctx, type, freq, t, dur, vol, cutoff, detune) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        if (detune) osc.detune.setValueAtTime(detune, t);
        let node = osc;
        if (cutoff) {
            const f = ctx.createBiquadFilter();
            f.type = 'lowpass';
            f.frequency.setValueAtTime(cutoff, t);
            f.frequency.exponentialRampToValueAtTime(Math.max(150, cutoff * 0.3), t + dur);
            osc.connect(f);
            node = f;
        }
        node.connect(g);
        g.connect(musicMaster);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.start(t);
        osc.stop(t + dur + 0.03);
    }

    function musicNoiseHit(ctx, t, dur, vol, filterType, freq) {
        const src = ctx.createBufferSource();
        src.buffer = musicNoise;
        const f = ctx.createBiquadFilter();
        f.type = filterType;
        f.frequency.setValueAtTime(freq, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(musicMaster);
        src.start(t);
        src.stop(t + dur + 0.02);
    }

    function musicPlayStep(ctx, step, t, stepDur) {
        const s = step % 16;
        const bar = Math.floor(step / 16) % 8;
        const chord = MUSIC_CHORDS[Math.floor(bar / 2) % 4];

        // תוף בס: ארבע על הרצפה
        if (s % 4 === 0) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(150, t);
            osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
            g.gain.setValueAtTime(0.9, t);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
            osc.connect(g); g.connect(musicMaster);
            osc.start(t); osc.stop(t + 0.26);
        }
        // סנר / מחיאה
        if (s === 4 || s === 12) musicNoiseHit(ctx, t, 0.13, 0.42, 'bandpass', 1900);
        // האט
        if (s % 2 === 0) musicNoiseHit(ctx, t, s % 4 === 2 ? 0.09 : 0.035, s % 4 === 2 ? 0.2 : 0.09, 'highpass', 7000);
        // בס פועם
        if (MUSIC_BASS_STEPS.includes(s)) {
            const note = chord.root + (s === 6 || s === 14 ? 12 : 0);
            musicTone(ctx, 'sawtooth', midiHz(note), t, stepDur * 1.9, 0.38, 520);
        }
        // ארפג'יו מעל האקורד (חזק יותר אחרי שני התיבות הראשונות)
        const arpNote = chord.tones[MUSIC_ARP[s]] + 12;
        musicTone(ctx, 'triangle', midiHz(arpNote), t, stepDur * 1.5, bar < 2 ? 0.06 : 0.095, 3000);
        if (bar >= 4 && s % 4 === 0) musicTone(ctx, 'square', midiHz(chord.tones[2] + 24), t, stepDur * 2.2, 0.035, 2400);
        // פאד רך שמחזיק את האקורד כל תיבה
        if (s === 0) {
            const barDur = stepDur * 16;
            chord.tones.forEach((n, i) => {
                const pad = ctx.createOscillator();
                const f = ctx.createBiquadFilter();
                const g = ctx.createGain();
                pad.type = 'sawtooth';
                pad.frequency.setValueAtTime(midiHz(n), t);
                pad.detune.setValueAtTime((i - 1) * 9, t);
                f.type = 'lowpass';
                f.frequency.setValueAtTime(900, t);
                g.gain.setValueAtTime(0.0001, t);
                g.gain.linearRampToValueAtTime(0.03, t + 0.35);
                g.gain.linearRampToValueAtTime(0.0001, t + barDur);
                pad.connect(f); f.connect(g); g.connect(musicMaster);
                pad.start(t); pad.stop(t + barDur + 0.05);
            });
        }
    }

    function musicSchedule() {
        const ctx = audioCtx;
        if (!ctx || !musicPlaying) return;
        const stepDur = 60 / MUSIC_BPM / 4;
        if (musicNextTime < ctx.currentTime - 0.5) musicNextTime = ctx.currentTime + 0.05;
        while (musicNextTime < ctx.currentTime + 0.15) {
            musicPlayStep(ctx, musicStep, musicNextTime, stepDur);
            musicNextTime += stepDur;
            musicStep = (musicStep + 1) % 128;
        }
    }

    function startMusic() {
        const ctx = getAudioCtx();
        if (!ctx || musicPlaying) return;
        if (ctx.state === 'suspended') ctx.resume();
        if (!musicMaster) {
            musicMaster = ctx.createGain();
            musicMaster.connect(ctx.destination);
            musicNoise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
            const d = musicNoise.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        const now = ctx.currentTime;
        musicMaster.gain.cancelScheduledValues(now);
        musicMaster.gain.setValueAtTime(0.0001, now);
        musicMaster.gain.linearRampToValueAtTime(MUSIC_VOLUME, now + 0.6);
        musicNextTime = now + 0.08;
        musicPlaying = true;
        musicTimer = setInterval(musicSchedule, 30);
    }

    function stopMusic() {
        if (!musicPlaying) return;
        musicPlaying = false;
        clearInterval(musicTimer);
        musicTimer = null;
        if (musicMaster && audioCtx) {
            const now = audioCtx.currentTime;
            musicMaster.gain.cancelScheduledValues(now);
            musicMaster.gain.setValueAtTime(Math.max(0.0001, musicMaster.gain.value), now);
            musicMaster.gain.linearRampToValueAtTime(0.0001, now + 0.25);
        }
    }

    // מנגן רק כשיש משחק פעיל (התחיל, לא בעצירה, לא נגמר) והעמוד גלוי.
    function syncMusic() {
        const shouldPlay = isGameStarted && !isPaused && !isGameOver && !document.hidden;
        if (shouldPlay) {
            startMusic();
        } else {
            stopMusic();
            if (!isGameStarted || isGameOver) musicStep = 0;   // ריצה חדשה מתחילה את המוזיקה מההתחלה
        }
    }
    setInterval(syncMusic, 250);

    // דפדפנים מאפשרים סאונד רק אחרי נגיעה: פותחים את האודיו בנגיעה הראשונה.
    ['pointerdown', 'touchstart', 'click'].forEach(ev => {
        window.addEventListener(ev, () => {
            const c = getAudioCtx();
            if (c && c.state === 'suspended') c.resume();
        }, { passive: true });
    });

    // ==========================================
    // 8. יצירת סלעים, כדורים ומטבעות
    // ==========================================
    // משאבים משותפים לקליעים: אותה גאומטריה/חומר משמשים את כל היריות.
    // כך אפשר לחדד את המראה בלי ליצור ולשחרר עשרות גאומטריות וחומרים בזמן המשחק.
    const PROJECTILE_GEO = {
        core: new THREE.SphereGeometry(1, 12, 10),
        shell: new THREE.SphereGeometry(1, 12, 10),
        halo: new THREE.SphereGeometry(1, 10, 8),
        trail: new THREE.ConeGeometry(1, 1, 8, 1, true)
    };
    const PROJECTILE_MAT = {
        goldCore: new THREE.MeshBasicMaterial({ color: 0xfff2b0, toneMapped: false }),
        goldShell: new THREE.MeshBasicMaterial({ color: 0xffa21c, opacity: 0.38, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
        goldHalo: new THREE.MeshBasicMaterial({ color: 0xff5d0a, opacity: 0.075, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
        goldTrail: new THREE.MeshBasicMaterial({ color: 0xff6a10, opacity: 0.42, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
        blueCore: new THREE.MeshBasicMaterial({ color: 0xdaf6ff, toneMapped: false }),
        blueShell: new THREE.MeshBasicMaterial({ color: 0x2f8cff, opacity: 0.38, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
        blueHalo: new THREE.MeshBasicMaterial({ color: 0x1a50ff, opacity: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
        blueTrail: new THREE.MeshBasicMaterial({ color: 0x39aaff, opacity: 0.48, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    };

    // קרטון: קליע מצויר (ראש כתום-צהוב עם קו מתאר חום, הבהק לבן וזנב מהירות מתחדד) - Sprite אחד משותף
    let _toonBulletMat = null;
    function toonBulletMaterial() {
        if (_toonBulletMat) return _toonBulletMat;
        const W = 64, H = 192, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
        // זנב: להבה מתחדדת בשני גוונים עם קו מתאר
        const tail = (w, col) => { g.beginPath(); g.moveTo(32 - w, 52); g.quadraticCurveTo(32 - w * 0.7, 120, 32, 188); g.quadraticCurveTo(32 + w * 0.7, 120, 32 + w, 52); g.closePath(); g.fillStyle = col; g.fill(); };
        tail(19, '#5a2a08'); tail(15, '#ff8a1c'); tail(8, '#ffd84a');
        // ראש הקליע
        const head = (r, col) => { g.beginPath(); g.ellipse(32, 44, r, r * 1.35, 0, 0, 6.283); g.fillStyle = col; g.fill(); };
        head(25, '#5a2a08'); head(21, '#ffa21c'); head(14, '#ffe26a');
        g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.ellipse(24, 32, 5, 9, -0.3, 0, 6.283); g.fill();
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
        _toonBulletMat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
        return _toonBulletMat;
    }
    // קרטון: חומרי Sprite מצוירים לנשקים המיוחדים (לייזר, ברק). כל אחד נוצר פעם אחת ומשותף לכל היריות.
    const _toonWpn = {};
    function toonWeaponMat(kind) {
        if (_toonWpn[kind]) return _toonWpn[kind];
        const c = document.createElement('canvas'), g = c.getContext('2d');
        if (kind === 'laser') {   // קרן לייזר מצוירת: קפסולה אדומה עם קו מתאר כהה וליבה בהירה
            c.width = 48; c.height = 192;
            const cap = (w, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(24 - w, 24); g.arc(24, 24, w, Math.PI, 0); g.lineTo(24 + w, 168); g.arc(24, 168, w, 0, Math.PI); g.closePath(); g.fill(); };
            cap(21, '#4a0610'); cap(16, '#ff2a3c'); cap(8, '#ffd0d6');
        } else {   // כדור ברק מצויר: כדור תכלת עם קו מתאר כחול כהה, הבהק לבן וברק צהוב קטן
            c.width = c.height = 128;
            const circ = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(64, 64, r, 0, 6.283); g.fill(); };
            circ(46, '#0c2a6a'); circ(39, '#2fa8ff'); circ(26, '#9fe2ff');
            g.fillStyle = '#fff'; g.beginPath(); g.ellipse(50, 47, 9, 6, -0.6, 0, 6.283); g.fill();
            const bolt = (col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); g.moveTo(70, 34); g.lineTo(56, 64); g.lineTo(72, 64); g.lineTo(58, 94); g.stroke(); };
            bolt('#0c2a6a', 10); bolt('#ffe84a', 5);
        }
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
        return (_toonWpn[kind] = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
    }
    function spawnBullet(x, y, z, weapon, streamIdx) {
        const bullet = new THREE.Group();
        const blue = weapon === 'lightning';
        const mats = blue
            ? [PROJECTILE_MAT.blueCore, PROJECTILE_MAT.blueShell, PROJECTILE_MAT.blueHalo, PROJECTILE_MAT.blueTrail]
            : [PROJECTILE_MAT.goldCore, PROJECTILE_MAT.goldShell, PROJECTILE_MAT.goldHalo, PROJECTILE_MAT.goldTrail];

        const core = new THREE.Mesh(PROJECTILE_GEO.core, mats[0]);
        core.scale.set(0.15, 0.22, 0.15);
        const shell = new THREE.Mesh(PROJECTILE_GEO.shell, mats[1]);
        shell.scale.set(0.24, 0.34, 0.24);
        const halo = new THREE.Mesh(PROJECTILE_GEO.halo, mats[2]);
        halo.scale.set(0.34, 0.50, 0.34);
        // זנב אנרגיה מחודד מאחורי הקליע, ללא חלקיקים נוספים.
        const trail = new THREE.Mesh(PROJECTILE_GEO.trail, mats[3]);
        trail.scale.set(0.11, 0.75, 0.11);
        trail.rotation.x = Math.PI;
        trail.position.y = -0.45;

        bullet.add(halo, shell, core, trail);
        if (CLASSIC_TOON_ON && !blue) {   // קרטון: מסתירים את הקליע הזוהר ומציגים את המצויר
            halo.visible = shell.visible = core.visible = trail.visible = false;
            const sp = new THREE.Sprite(toonBulletMaterial());
            sp.center.set(0.5, 0.77); sp.scale.set(0.5, 1.5, 1); sp.renderOrder = 18;
            bullet.add(sp);
        }
        bullet.position.set(x, y, z);
        bullet.userData = { core, trail, weapon: weapon || null, stream: streamIdx || 0, dmgMult: weapon ? 1 : starDmgMult('standard') };
        // ברק: הקליע נשאר בלתי נראה לצורך חישוב הפגיעה; כדור הפלזמה מצויר בנפרד (updatePlasmaOrbs).
        if (blue) {
            bullet.visible = false;
            // כדור פלזמה נראה רק על חלק מהקליעים (בקצב אש גבוה יש המון קליעים) - במרווחים קבועים ויציבים.
            const si = streamIdx || 0;
            lightningSeq[si] = (lightningSeq[si] || 0) + 1;
            bullet.userData.orb = ((lightningSeq[si] - 1) % lightningOrbEvery) === 0;
        }
        scene.add(bullet);
        bullets.push(bullet);
        return bullet;
    }


    // ==========================================
    // נשקים מיוחדים: רקטות / ברק / לייזר
    // ==========================================
    const ROCKET_DAMAGE = 2.2;        // x כוח ירי, במרכז הפיצוץ
    const ROCKET_RADIUS = 2.3;        // רדיוס הפיצוץ
    const ROCKET_SPEED = 0.30;        // איטית מקליע רגיל (0.42)
    const ROCKET_RATE = 1.8;          // ירי איטי יותר (רגיל: 4 לשנייה)
    const LIGHTNING_DAMAGE = 1.2;     // x כוח ירי בפגיעה הראשונה
    const LIGHTNING_JUMPS = 3;        // כמה קפיצות נוספות בין סלעים
    const LIGHTNING_RANGE = 4.8;      // מרחק מקסימלי לקפיצה
    const LIGHTNING_FALLOFF = 0.7;    // כל קפיצה חלשה יותר
    const LASER_DAMAGE = 0.5;         // x כוח ירי לכל קרן בכל פעימה
    const LASER_TICKS_PER_SEC = 6;    // פעימות לשנייה (גדל עם קצב האש)
    const LASER_TOP_Y = 17;

    const weaponFx = [];
    const pendingWeaponHits = [];
    const delayedBlasts = [];
    const laserBeams = [];
    let lastLaserTick = 0;

    // פגיעה בסלע שלא דרך לולאת הכדורים (פיצוץ / ברק / לייזר).
    function damageRock(r, dmg, withBurst) {
        const idx = rocks.indexOf(r);
        if (idx < 0) return;
        const data = r.userData;
        const amount = Math.max(1, Math.round(dmg));
        data.hp -= amount;
        data.flash = 1;
        score += amount;
        if (withBurst) spawnImpactBurst(r.position.x, r.position.y, r.position.z);

        if (data.hp <= 0) {
            if (Math.random() > 0.3) spawnCoin(r.position.x, r.position.y);
            splitRockIntoChildren(r, data);
            missionOnRock();
            removeRock(r, idx);
            updateUI();
        } else {
            updateRockLabel(r);
        }
    }

    // נשק מים: טיפת מים זוהרת + שובל בועות קטנות. שני קנבסים משותפים, Sprites בלבד — זול מאוד.
    function makeBubbleTextures() {
        // בועה: מילוי שקוף-תכלכל, שפה בהירה וניצוץ
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const g = c.getContext('2d');
        let gr = g.createRadialGradient(64, 64, 8, 64, 64, 58);
        gr.addColorStop(0, 'rgba(120,215,255,0.55)'); gr.addColorStop(0.75, 'rgba(70,170,255,0.55)'); gr.addColorStop(1, 'rgba(160,230,255,0.95)');
        g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fill();
        g.lineWidth = 5; g.strokeStyle = 'rgba(225,248,255,0.95)'; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke();
        if (CLASSIC_TOON_ON) { g.lineWidth = 7; g.strokeStyle = '#10386e'; g.beginPath(); g.arc(64, 64, 59, 0, Math.PI * 2); g.stroke(); }   // קרטון: קו מתאר כחול כהה
        g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.ellipse(46, 44, 13, 8, -0.7, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(82, 86, 5, 0, Math.PI * 2); g.fill();
        const bubble = new THREE.CanvasTexture(c); bubble.encoding = THREE.sRGBEncoding;
        // זוהר רך מאחורי הטיפה
        const c2 = document.createElement('canvas'); c2.width = c2.height = 128;
        const g2 = c2.getContext('2d');
        gr = g2.createRadialGradient(64, 64, 4, 64, 64, 62);
        gr.addColorStop(0, 'rgba(210,245,255,0.9)'); gr.addColorStop(0.35, 'rgba(70,175,255,0.55)'); gr.addColorStop(1, 'rgba(30,120,255,0)');
        g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
        const glow = new THREE.CanvasTexture(c2); glow.encoding = THREE.sRGBEncoding;
        return { bubble, glow };
    }
    const WATER_TEX = makeBubbleTextures();
    const ROCKET_MAT = {
        bubble: new THREE.SpriteMaterial({ map: WATER_TEX.bubble, transparent: true, depthWrite: false }),
        glow: new THREE.SpriteMaterial({ map: WATER_TEX.glow, transparent: true, depthWrite: false })
    };
    const WATER_TRAIL = [[-0.42, 0.30, 0.20], [-0.80, -0.14, 0.15], [-1.12, 0.16, 0.11], [-1.40, -0.08, 0.08]];   // [y, x, גודל]

    function spawnRocket(x, y, z) {
        const g = new THREE.Group();
        const glow = new THREE.Sprite(ROCKET_MAT.glow);
        glow.scale.set(1.15, 1.15, 1);
        const drop = new THREE.Sprite(ROCKET_MAT.bubble);
        drop.scale.set(0.58, 0.58, 1);
        g.add(glow, drop);
        WATER_TRAIL.forEach(([ty, tx, ts]) => {
            const sp = new THREE.Sprite(ROCKET_MAT.bubble);
            sp.position.set(tx * 0.5, ty * 0.75, 0);
            sp.scale.set(ts * 1.6, ts * 1.6, 1);
            g.add(sp);
        });
        g.position.set(x, y, z);
        g.userData = { weapon: 'rocket', speed: ROCKET_SPEED, flame: new THREE.Object3D() };   // flame: ריק (הקוד הישן רק משנה לו גודל)
        scene.add(g);
        bullets.push(g);
    }

    // סרט דק שפונה למצלמה (קו ברק): נקודות [x, y] -> רצועה אחת.
    function makeRibbon(pts, width, color, opacity) {
        const n = pts.length;
        const pos = new Float32Array(n * 2 * 3);
        const idx = [];
        for (let i = 0; i < n; i++) {
            const a = pts[Math.max(0, i - 1)];
            const b = pts[Math.min(n - 1, i + 1)];
            let dx = b[0] - a[0], dy = b[1] - a[1];
            const l = Math.hypot(dx, dy) || 1;
            dx /= l; dy /= l;
            const nx = -dy, ny = dx;
            const hw = width * 0.5 * (0.45 + 0.55 * Math.sin(Math.PI * i / (n - 1)));
            pos.set([pts[i][0] + nx * hw, pts[i][1] + ny * hw, 0.4, pts[i][0] - nx * hw, pts[i][1] - ny * hw, 0.4], i * 6);
            if (i < n - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setIndex(idx);
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
            color, transparent: true, opacity, depthWrite: false, depthTest: false,
            blending: THREE.AdditiveBlending, side: THREE.DoubleSide
        }));
        mesh.renderOrder = 20;
        mesh.userData.baseOpacity = opacity;
        return mesh;
    }

    // ברקים ממאגר: 3 סרטים קבועים לכל ברק, שנעשים בהם שימוש חוזר (בלי יצירת גיאומטריה וחומר בכל פגיעה).
    const BOLT_SEGS = 7;
    const BOLT_IDX = (function () {
        const idx = [];
        for (let i = 0; i < BOLT_SEGS; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
        return idx;
    })();
    const BOLT_LAYERS = [[0.50, 0x2a1fd0, 0.5], [0.20, 0x6fd8ff, 0.9], [0.07, 0xffffff, 1.0]];
    const boltPool = [];
    function getBoltFx() {
        let g = boltPool.pop();
        if (!g) {
            g = new THREE.Group();
            BOLT_LAYERS.forEach(([w, c, o]) => {
                const geo = new THREE.BufferGeometry();
                geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((BOLT_SEGS + 1) * 2 * 3), 3));
                geo.setIndex(BOLT_IDX);
                const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
                    color: c, transparent: true, opacity: o, depthWrite: false, depthTest: false,
                    blending: THREE.NormalBlending, side: THREE.DoubleSide
                }));
                mesh.renderOrder = 20;
                mesh.frustumCulled = false;
                mesh.userData.baseOpacity = o;
                mesh.userData.w = w;
                g.add(mesh);
            });
            g.userData = { type: 'bolt', life: 9, maxLife: 9 };
        }
        g.userData.life = 9;
        g.userData.maxLife = 9;
        return g;
    }

    function spawnBolt(x1, y1, x2, y2) {
        const segs = BOLT_SEGS;
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const px = -dy / len, py = dx / len;
        const pts = [];
        for (let i = 0; i <= segs; i++) {
            const t = i / segs;
            const j = (i === 0 || i === segs) ? 0 : (Math.random() - 0.5) * 0.7;
            pts.push([x1 + dx * t + px * j, y1 + dy * t + py * j]);
        }
        const g = getBoltFx();
        const n = pts.length;
        g.children.forEach(mesh => {
            const width = mesh.userData.w;
            const arr = mesh.geometry.attributes.position.array;
            for (let i = 0; i < n; i++) {
                const a = pts[Math.max(0, i - 1)];
                const b = pts[Math.min(n - 1, i + 1)];
                let ddx = b[0] - a[0], ddy = b[1] - a[1];
                const l = Math.hypot(ddx, ddy) || 1;
                ddx /= l; ddy /= l;
                const nx = -ddy, ny = ddx;
                const hw = width * 0.5 * (0.45 + 0.55 * Math.sin(Math.PI * i / (n - 1)));
                const o = i * 6;
                arr[o] = pts[i][0] + nx * hw; arr[o + 1] = pts[i][1] + ny * hw; arr[o + 2] = 0.4;
                arr[o + 3] = pts[i][0] - nx * hw; arr[o + 4] = pts[i][1] - ny * hw; arr[o + 5] = 0.4;
            }
            mesh.geometry.attributes.position.needsUpdate = true;
            mesh.material.opacity = mesh.userData.baseOpacity;
        });
        scene.add(g);
        weaponFx.push(g);
    }

    function spawnBlastFx(x, y, R) {
        const ring = new THREE.Mesh(
            FX_GEO.blastRing,
            new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
        );
        ring.position.set(x, y, 0.5);
        ring.renderOrder = 20;
        ring.userData = { type: 'blastRing', life: 16, maxLife: 16, baseOpacity: 0.9, R: R || ROCKET_RADIUS };
        scene.add(ring);
        weaponFx.push(ring);

        const ball = new THREE.Mesh(
            FX_GEO.blastBall,
            new THREE.MeshBasicMaterial({ color: 0x1f8cff, transparent: true, opacity: 0.55, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })
        );
        ball.position.set(x, y, 0.5);
        ball.renderOrder = 19;
        ball.userData = { type: 'blastBall', life: 12, maxLife: 12, baseOpacity: 0.7, R: R || ROCKET_RADIUS };
        scene.add(ball);
        weaponFx.push(ball);

        spawnImpactBurst(x, y, 0, 0x4fb8ff);
        spawnImpactBurst(x, y, 0, 0xd8f4ff);
    }

    function disposeWeaponFx(fx) {
        scene.remove(fx);
        if (fx.userData && fx.userData.type === 'bolt') { boltPool.push(fx); return; }   // חוזר למאגר
        fx.traverse(c => {
            if (c.geometry && !c.geometry.userData.shared) c.geometry.dispose();
            if (c.material) c.material.dispose();
        });
    }
    // גיאומטריות משותפות לטבעות/כדורים של הפגיעות (לא נוצרות ולא נמחקות בכל פגיעה)
    const FX_GEO = {
        blastRing: new THREE.RingGeometry(0.78, 1.0, 32),
        blastBall: new THREE.SphereGeometry(1, 14, 10),
        plasmaRing: new THREE.RingGeometry(0.88, 1.0, 32),
        plasmaFlash: new THREE.SphereGeometry(1, 12, 10)
    };
    Object.values(FX_GEO).forEach(g => { g.userData.shared = true; });

    function updateWeaponFx() {
        for (let i = weaponFx.length - 1; i >= 0; i--) {
            const fx = weaponFx[i];
            const d = fx.userData;
            d.life -= 1;
            const k = Math.max(0, d.life / d.maxLife);
            if (d.type === 'bolt') {
                fx.children.forEach(c => { c.material.opacity = c.userData.baseOpacity * k * (0.7 + 0.3 * Math.random()); });
            } else if (d.type === 'blastRing') {
                const prog = 1 - k;
                fx.scale.setScalar(0.4 + prog * (d.R || ROCKET_RADIUS) * 1.05);
                fx.material.opacity = d.baseOpacity * k;
            } else if (d.type === 'plasmaRing') {
                fx.scale.setScalar(0.3 + (1 - k) * 1.4);
                fx.material.opacity = d.baseOpacity * k;
            } else if (d.type === 'plasmaFlash') {
                fx.scale.setScalar(0.15 + (1 - k) * 0.4);
                fx.material.opacity = d.baseOpacity * k * k;
            } else if (d.type === 'blastBall') {
                const prog = 1 - k;
                fx.scale.setScalar(0.3 + prog * (d.R || ROCKET_RADIUS) * 0.75);
                fx.material.opacity = d.baseOpacity * k * k;
            }
            if (d.life <= 0) {
                disposeWeaponFx(fx);
                weaponFx.splice(i, 1);
            }
        }
    }

    // פגיעת פלזמה: טבעת תכולה + הבזק לבן-כחול
    function spawnPlasmaImpact(x, y) {
        const ring = new THREE.Mesh(
            FX_GEO.plasmaRing,
            new THREE.MeshBasicMaterial({ color: 0x3fb8ff, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, blending: THREE.NormalBlending, side: THREE.DoubleSide })
        );
        ring.position.set(x, y, 0.5);
        ring.renderOrder = 20;
        ring.userData = { type: 'plasmaRing', life: 12, maxLife: 12, baseOpacity: 0.85 };
        scene.add(ring);
        weaponFx.push(ring);

        const flash = new THREE.Mesh(
            FX_GEO.plasmaFlash,
            new THREE.MeshBasicMaterial({ color: 0x59d0ff, transparent: true, opacity: 0.55, depthWrite: false, depthTest: false, blending: THREE.NormalBlending })
        );
        flash.position.set(x, y, 0.5);
        flash.renderOrder = 21;
        flash.userData = { type: 'plasmaFlash', life: 8, maxLife: 8, baseOpacity: 0.55 };
        scene.add(flash);
        weaponFx.push(flash);

        spawnImpactBurst(x, y, 0, 0x9fe6ff);
    }

    function explodeRocket(x, y, opts) {
        const o = opts || {};
        const R = ROCKET_RADIUS * rocketRadiusMult() * (o.rScale || 1);
        const dmgMul = starDmgMult('rocket') * (o.dScale || 1);
        spawnBlastFx(x, y, R);
        playSound('hit');
        rocks.slice().forEach(r => {
            const d = Math.hypot(r.position.x - x, r.position.y - y);
            const reach = R + r.userData.size * 0.6;
            if (d < reach) {
                const falloff = 1 - 0.5 * Math.min(1, d / reach);   // 100% במרכז, 50% בקצה
                damageRock(r, firePower * ROCKET_DAMAGE * dmgMul * falloff, true);
            }
        });
        // כוכב 5: פיצוצים קטנים סביב הפיצוץ הראשי
        if (!o.noCluster && getStars('rocket') >= 5) {
            for (let i = 0; i < 4; i++) {
                const ang = (i / 4) * Math.PI * 2 + 0.6;
                delayedBlasts.push({ t: 7 + i * 3, x: x + Math.cos(ang) * R * 0.85, y: y + Math.sin(ang) * R * 0.85, rScale: 0.5, dScale: 0.45 });
            }
        }
    }

    function chainLightning(startRock, hitX, hitY) {
        const visited = new Set();
        let target = startRock;
        let prevX = hitX, prevY = hitY;
        // הנזק נספר בכל פגיעה, אבל הציור (ברקים + הבזק) רק כל ~100ms לכל סלע - אחרת המסך מתמלא וכבד
        const nowMs = performance.now();
        const drawFx = !startRock.userData.lastChainFx || nowMs - startRock.userData.lastChainFx > 100;
        if (drawFx) startRock.userData.lastChainFx = nowMs;
        const maxJumps = LIGHTNING_JUMPS + lightningExtraJumps();
        for (let jump = 0; jump <= maxJumps; jump++) {
            if (!target || !rocks.includes(target)) break;
            visited.add(target);
            const tx = target.position.x, ty = target.position.y;
            if (drawFx) {
                if (jump === 0) spawnPlasmaImpact(tx, ty);
                spawnBolt(prevX, prevY, tx, ty);
            }

            // הסלע הקרוב הבא (לפני שהפגיעה הנוכחית עלולה למחוק את הסלע)
            let best = null, bestD = LIGHTNING_RANGE;
            rocks.forEach(o => {
                if (visited.has(o)) return;
                const d = Math.hypot(o.position.x - tx, o.position.y - ty);
                if (d < bestD) { bestD = d; best = o; }
            });

            damageRock(target, firePower * LIGHTNING_DAMAGE * starDmgMult('lightning') * Math.pow(LIGHTNING_FALLOFF, jump), true);
            prevX = tx; prevY = ty;
            target = best;
        }
    }

    function processWeaponHits() {
        for (let i = delayedBlasts.length - 1; i >= 0; i--) {
            const d = delayedBlasts[i];
            d.t -= 1;
            if (d.t <= 0) {
                delayedBlasts.splice(i, 1);
                explodeRocket(d.x, d.y, { rScale: d.rScale, dScale: d.dScale, noCluster: true });
            }
        }
        if (!pendingWeaponHits.length) return;
        const hits = pendingWeaponHits.splice(0);
        let blasts = 0;
        hits.forEach(h => {
            if (h.type === 'rocket') {
                explodeRocket(h.x, h.y);
                blasts++;
            } else if (h.type === 'lightning') {
                chainLightning(h.rock, h.x, h.y);
            }
        });
        if (blasts) cannonRecoil = Math.max(cannonRecoil, 0.03);
    }

    // ---- לייזר: שתי קרני אור רציפות מהקנים, חודרות דרך כל הסלעים שבקו ----
    function ensureLaserBeams() {
        if (laserBeams.length) return;
        for (let i = 0; i < 2; i++) {
            const g = new THREE.Group();
            const mk = (rad, color, op) => {
                const m = new THREE.Mesh(
                    new THREE.CylinderGeometry(rad, rad, 1, 10),
                    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })
                );
                m.renderOrder = 18;
                return m;
            };
            const outer = mk(0.36, 0x1f9bff, 0.14);
            const glow = mk(0.20, 0x5fd3ff, 0.35);
            const core = mk(0.07, 0xffffff, 0.95);
            g.add(outer, glow, core);
            g.userData = { outer, glow, core };
            g.visible = false;
            scene.add(g);
            laserBeams.push(g);
        }
    }

    function hideLaser() {
        laserBeams.forEach(g => { g.visible = false; });
    }

    function updateLaser(time, xs, y0) {
        ensureLaserBeams();
        const len = Math.max(1, LASER_TOP_Y - y0);
        laserBeams.forEach((g, i) => {
            g.visible = true;
            g.position.set(xs[i], y0 + len / 2, 0.4);
            const flick = 1 + 0.12 * Math.sin(time * 0.045 + i * 1.7);
            g.userData.outer.scale.set(flick * 1.1, len, flick * 1.1);
            g.userData.glow.scale.set(flick, len, flick);
            g.userData.core.scale.set(1, len, 1);
        });

        const tickMs = 1000 / (LASER_TICKS_PER_SEC * fireRate);
        if (time - lastLaserTick < tickMs) return;
        lastLaserTick = time;
        cannonRecoil = Math.max(cannonRecoil, 0.04);

        let hitAny = false;
        rocks.slice().forEach(r => {
            if (r.position.y < y0 - r.userData.size * 0.4) return;
            xs.forEach(bx => {
                if (!rocks.includes(r)) return;
                if (Math.abs(r.position.x - bx) < r.userData.size * 0.85 + 0.1) {
                    damageRock(r, firePower * LASER_DAMAGE, true);
                    hitAny = true;
                }
            });
        });
        if (hitAny) playSound('hit');
    }

    // ---- לייזר: יריות בלסטר קצרות כמו במלחמת הכוכבים (במקום קרניים רציפות) ----
    // כל ירייה היא "גלולה" זוהרת שטסה למעלה ועוברת דרך כל הסלעים (פעם אחת לכל סלע).
    const LASER_BOLT_COLOR = 0xff0808;   // גוף אדום טהור וברור
    const LASER_BOLT_CORE = 0xff3030;    // ליבה אדומה בוהקת — ללא גוון לבן
    const LASER_BOLT_SPEED = 0.95;       // מהירה בהרבה מקליע רגיל (0.42)
    const LASER_BOLT_DAMAGE = 0.75;      // x כוח ירי לכל סלע שהירייה חודרת
    const laserBolts = [];
    let laserBoltShared = null;
    let lastLaserHitSnd = 0;

    function getLaserBoltShared() {
        if (laserBoltShared) return laserBoltShared;
        const mat = (color, op) => new THREE.MeshBasicMaterial({
            color, transparent: true, opacity: op, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending
        });
        laserBoltShared = {
            geo: new THREE.SphereGeometry(1, 14, 10),
            outer: mat(0xff0018, 0.34),
            mid: mat(LASER_BOLT_COLOR, 0.90),
            core: mat(LASER_BOLT_CORE, 1.0)
        };
        return laserBoltShared;
    }

    function spawnLaserBolt(x, y) {
        const sh = getLaserBoltShared();
        const g = new THREE.Group();
        const layer = (material, sx, sy) => {
            const m = new THREE.Mesh(sh.geo, material);
            m.scale.set(sx, sy, sx);
            m.renderOrder = 19;
            g.add(m);
        };
        if (CLASSIC_TOON_ON) {   // קרטון: קרן מצוירת אחת
            const sp = new THREE.Sprite(toonWeaponMat('laser')); sp.scale.set(0.34, 1.6, 1); sp.renderOrder = 19; g.add(sp);
        } else {
        layer(sh.outer, 0.36, 1.24);   // הילה רחבה ומוארכת
        layer(sh.mid, 0.19, 1.02);     // גוף אדום צפוף
        layer(sh.core, 0.075, 0.78);   // ליבה לבנה חמה
        }
        g.position.set(x, y + 0.5, 0.4);
        g.userData = { hit: new Set() };
        scene.add(g);
        laserBolts.push(g);
    }

    function updateLaserBolts(time) {
        for (let i = laserBolts.length - 1; i >= 0; i--) {
            const b = laserBolts[i];
            const y0 = b.position.y;
            b.position.y += LASER_BOLT_SPEED;
            const y1 = b.position.y;
            const hit = b.userData.hit;
            let hitSomething = false;
            for (let k = rocks.length - 1; k >= 0; k--) {
                const r = rocks[k];
                if (!r || hit.has(r)) continue;
                const sz = r.userData.size;
                if (Math.abs(r.position.x - b.position.x) > (sz * 0.85 + 0.08) * laserWidthMult()) continue;
                if (r.position.y < y0 - sz * 0.6 || r.position.y > y1 + sz * 0.6) continue;
                hit.add(r);
                damageRock(r, firePower * LASER_BOLT_DAMAGE * starDmgMult('laser'), true);
                hitSomething = true;
            }
            if (hitSomething && time - lastLaserHitSnd > 70) {
                lastLaserHitSnd = time;
                playSound('hit');
            }
            if (b.position.y > LASER_TOP_Y + 1) {
                scene.remove(b);
                laserBolts.splice(i, 1);
            }
        }
    }

    function clearLaserBolts() {
        laserBolts.forEach(g => scene.remove(g));
        laserBolts.length = 0;
    }

    // ---- ברק: זרמי חשמל כחולים שיוצאים מהקנים (במקום כדורים) ----
    // כל קנה מצייר פס חשמל מחוספס שעובר דרך הקליעים שלו, ולכן הוא נשבר ונעקם יחד עם תנועת התותח
    // ונעצר בסלע שנפגע. מרכז לבן, זוהר כחול סביבו, והבהוב מחדש בכל פריים.
    const STREAM_MAX_PTS = 600;     // נקודות לכל פס (חיץ קבוע, בלי הקצאות בכל פריים)
    const STREAM_GAP = 2.6;         // קליעים קרובים מזה מתחברים לזרם אחד
    const STREAM_TAIL = 1.7;        // אורך הזרם מאחורי קליע בודד (קצב אש נמוך)
    const STREAM_STEP = 0.42;       // אורך מקטע ברק
    const STREAM_JITTER = 0.26;     // עוצמת ההתעקמות הצידה
    const lightningStreams = [];    // לכל קנה: { layers: [3 ריבונים] }
    let streamMuzzleXs = null, streamMuzzleY = 0;

    function createStreamRibbon(width, color, opacity) {
        const geo = new THREE.BufferGeometry();
        const pos = new Float32Array(STREAM_MAX_PTS * 2 * 3);
        const idx = new Uint16Array(STREAM_MAX_PTS * 6);
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
        geo.setIndex(new THREE.BufferAttribute(idx, 1).setUsage(THREE.DynamicDrawUsage));
        geo.setDrawRange(0, 0);
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
            color, transparent: true, opacity, depthWrite: false, depthTest: false,
            blending: THREE.AdditiveBlending, side: THREE.DoubleSide
        }));
        mesh.renderOrder = 21;
        mesh.frustumCulled = false;
        mesh.visible = false;
        mesh.userData = { width, pos, idx, geo, baseOpacity: opacity };
        scene.add(mesh);
        return mesh;
    }

    function ensureLightningStream(i) {
        while (lightningStreams.length <= i) {
            lightningStreams.push({
                layers: [
                    createStreamRibbon(0.52, 0x1f6bff, 0.20),   // זוהר חיצוני
                    createStreamRibbon(0.24, 0x59b8ff, 0.55),   // גוף כחול
                    createStreamRibbon(0.09, 0xffffff, 1.0)     // ליבה לבנה
                ]
            });
        }
        return lightningStreams[i];
    }

    function fillStreamRibbon(mesh, strands) {
        const u = mesh.userData;
        let vi = 0, ii = 0;
        for (let s = 0; s < strands.length; s++) {
            const pts = strands[s];
            const n = pts.length;
            if (n < 2) continue;
            if (vi + n > STREAM_MAX_PTS) break;
            for (let i = 0; i < n; i++) {
                const a = pts[i > 0 ? i - 1 : 0], b = pts[i < n - 1 ? i + 1 : n - 1];
                let dx = b[0] - a[0], dy = b[1] - a[1];
                const l = Math.hypot(dx, dy) || 1;
                dx /= l; dy /= l;
                const nx = -dy, ny = dx;
                const hw = u.width * 0.5 * pts[i][2];
                const o = (vi + i) * 6;
                u.pos[o] = pts[i][0] + nx * hw; u.pos[o + 1] = pts[i][1] + ny * hw; u.pos[o + 2] = 0.45;
                u.pos[o + 3] = pts[i][0] - nx * hw; u.pos[o + 4] = pts[i][1] - ny * hw; u.pos[o + 5] = 0.45;
                if (i < n - 1) {
                    const k = (vi + i) * 2;
                    u.idx[ii] = k; u.idx[ii + 1] = k + 1; u.idx[ii + 2] = k + 2;
                    u.idx[ii + 3] = k + 1; u.idx[ii + 4] = k + 3; u.idx[ii + 5] = k + 2;
                    ii += 6;
                }
            }
            vi += n;
        }
        u.geo.attributes.position.needsUpdate = true;
        u.geo.index.needsUpdate = true;
        u.geo.setDrawRange(0, ii);
        mesh.visible = ii > 0;
        mesh.material.opacity = u.baseOpacity * (0.78 + Math.random() * 0.22);
    }

    // נקודות עוגן -> קו חשמל מחוספס (מקטעים קצרים עם סטייה אקראית לצדדים)
    function electrifyStrand(anchors) {
        const out = [];
        for (let i = 0; i < anchors.length - 1; i++) {
            const x1 = anchors[i][0], y1 = anchors[i][1], x2 = anchors[i + 1][0], y2 = anchors[i + 1][1];
            const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
            const px = -dy / len, py = dx / len;
            const k = Math.max(1, Math.round(len / STREAM_STEP));
            for (let j = 0; j < k; j++) {
                const t = j / k;
                const jit = (i === 0 && j === 0) ? 0 : (Math.random() - 0.5) * STREAM_JITTER;
                out.push([x1 + dx * t + px * jit, y1 + dy * t + py * jit, 1]);
            }
        }
        const last = anchors[anchors.length - 1];
        out.push([last[0], last[1], 1]);
        out[0][2] = 0.55;
        out[out.length - 1][2] = 0.3;
        return out;
    }

    function updateLightningStreams() {
        // איסוף קליעי הברק לפי קנה
        const perBarrel = [];
        for (let i = 0; i < bullets.length; i++) {
            const d = bullets[i].userData;
            if (d && d.weapon === 'lightning') {
                (perBarrel[d.stream] || (perBarrel[d.stream] = [])).push(bullets[i]);
            }
        }
        const count = Math.max(perBarrel.length, lightningStreams.length);
        for (let si = 0; si < count; si++) {
            const list = perBarrel[si];
            if (!list || !list.length) {
                if (lightningStreams[si]) lightningStreams[si].layers.forEach(m => { m.visible = false; });
                continue;
            }
            const stream = ensureLightningStream(si);
            list.sort((a, b) => a.position.y - b.position.y);
            const mx = streamMuzzleXs ? streamMuzzleXs[si] : list[0].position.x;
            const my = streamMuzzleY;

            // עוגנים: מהקנה דרך הקליעים. קליעים רחוקים נפרדים לפסים נפרדים עם זנב קצר.
            const strands = [];
            let cur = null, lastY = 0;
            for (let i = 0; i < list.length; i++) {
                const x = list[i].position.x, y = list[i].position.y;
                const isLast = i === list.length - 1;
                if (!cur) {
                    cur = (streamMuzzleXs && y - my <= STREAM_GAP) ? [[mx, my]] : [[x, y - STREAM_TAIL]];
                    lastY = cur[0][1];
                } else if (y - lastY > STREAM_GAP) {
                    strands.push(cur);
                    cur = [[x, y - STREAM_TAIL]];
                    lastY = cur[0][1];
                }
                if (y - lastY >= 0.3 || isLast) {
                    cur.push([x, y]);
                    lastY = y;
                }
            }
            if (cur) strands.push(cur);

            const dense = [];
            for (let s = 0; s < strands.length; s++) {
                if (strands[s].length >= 2) dense.push(electrifyStrand(strands[s]));
            }
            // ענפי ברק קצרים שקופצים הצידה
            if (dense.length && Math.random() < 0.4) {
                const base = dense[Math.floor(Math.random() * dense.length)];
                const p = base[1 + Math.floor(Math.random() * (base.length - 1))];
                const ang = Math.PI / 2 + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.8);
                const fl = 0.5 + Math.random() * 0.7;
                const ex = p[0] + Math.cos(ang) * fl, ey = p[1] + Math.sin(ang) * fl;
                dense.push([[p[0], p[1], 0.9],
                            [(p[0] + ex) / 2 + (Math.random() - 0.5) * 0.2, (p[1] + ey) / 2 + (Math.random() - 0.5) * 0.2, 0.7],
                            [ex, ey, 0.25]]);
            }
            stream.layers.forEach(m => fillStreamRibbon(m, dense));
        }
    }

    // ==========================================
    // כדורי פלזמה (נשק הברק): כדור זוהר עם "ורידי" חשמל שזורמים בתוכו, הילה, זנב,
    // וקשתות חשמל קטנות שקופצות סביבו. בריכה קבועה של כדורים - בלי הקצאות בכל פריים.
    // ==========================================
    const PLASMA_ORB_GAP = 2.2;       // מרווח בין כדורים נראים באותו קנה (יחידות עולם)
    const PLASMA_MAX = 24;            // מקסימום כדורים נראים בבת אחת
    const PLASMA_ARCS = 3;            // קשתות חשמל לכל כדור
    const plasmaUniforms = { uTime: { value: 0 } };
    const lightningSeq = [0, 0];
    let lightningOrbEvery = 1;
    const plasmaPool = [];
    let plasmaLayers = null;
    let plasmaAssets = null;

    function ensurePlasmaAssets() {
        if (plasmaAssets) return plasmaAssets;

        const glowCanvas = document.createElement('canvas');
        glowCanvas.width = glowCanvas.height = 128;
        const gx = glowCanvas.getContext('2d');
        const gg = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
        gg.addColorStop(0.00, 'rgba(255,255,255,1)');
        gg.addColorStop(0.10, 'rgba(215,248,255,0.95)');
        gg.addColorStop(0.28, 'rgba(110,205,255,0.55)');
        gg.addColorStop(0.55, 'rgba(70,110,255,0.20)');
        gg.addColorStop(1.00, 'rgba(40,30,200,0)');
        gx.fillStyle = gg;
        gx.fillRect(0, 0, 128, 128);

        const tailCanvas = document.createElement('canvas');
        tailCanvas.width = 32;
        tailCanvas.height = 128;
        const tx = tailCanvas.getContext('2d');
        const tg = tx.createLinearGradient(0, 0, 0, 128);
        tg.addColorStop(0.0, 'rgba(150,235,255,0.85)');
        tg.addColorStop(0.35, 'rgba(70,140,255,0.38)');
        tg.addColorStop(1.0, 'rgba(60,40,220,0)');
        tx.fillStyle = tg;
        tx.fillRect(0, 0, 32, 128);
        // מרכז חזק יותר בציר האנכי (זנב מחודד)
        const tmask = tx.createLinearGradient(0, 0, 32, 0);
        tmask.addColorStop(0.0, 'rgba(0,0,0,1)');
        tmask.addColorStop(0.5, 'rgba(0,0,0,0)');
        tmask.addColorStop(1.0, 'rgba(0,0,0,1)');
        tx.globalCompositeOperation = 'destination-out';
        tx.fillStyle = tmask;
        tx.globalAlpha = 0.9;
        tx.fillRect(0, 0, 32, 128);

        const mat = new THREE.ShaderMaterial({
            uniforms: plasmaUniforms,
            transparent: true,
            depthWrite: false,
            depthTest: false,
            blending: THREE.AdditiveBlending,
            vertexShader: [
                'varying vec3 vPos;',
                'varying vec3 vN;',
                'varying vec3 vV;',
                'void main() {',
                '  vPos = position;',
                '  vN = normalize(normalMatrix * normal);',
                '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
                '  vV = normalize(-mv.xyz);',
                '  gl_Position = projectionMatrix * mv;',
                '}'
            ].join('\n'),
            fragmentShader: [
                'precision highp float;',
                'uniform float uTime;',
                'varying vec3 vPos;',
                'varying vec3 vN;',
                'varying vec3 vV;',
                'float hash(vec3 p) {',
                '  p = fract(p * 0.3183099 + 0.1);',
                '  p *= 17.0;',
                '  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));',
                '}',
                'float noise(vec3 x) {',
                '  vec3 i = floor(x);',
                '  vec3 f = fract(x);',
                '  f = f * f * (3.0 - 2.0 * f);',
                '  return mix(mix(mix(hash(i + vec3(0.,0.,0.)), hash(i + vec3(1.,0.,0.)), f.x),',
                '                 mix(hash(i + vec3(0.,1.,0.)), hash(i + vec3(1.,1.,0.)), f.x), f.y),',
                '             mix(mix(hash(i + vec3(0.,0.,1.)), hash(i + vec3(1.,0.,1.)), f.x),',
                '                 mix(hash(i + vec3(0.,1.,1.)), hash(i + vec3(1.,1.,1.)), f.x), f.y), f.z);',
                '}',
                'float fbm(vec3 p) {',
                '  float a = 0.5, v = 0.0;',
                '  for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.07; a *= 0.5; }',
                '  return v;',
                '}',
                'void main() {',
                '  vec3 p = vPos * 7.0;',
                '  float n1 = fbm(p + vec3(0.0, uTime * 1.9, uTime * 0.8));',
                '  float n2 = fbm(p * 1.7 - vec3(uTime * 1.2, 0.0, uTime * 1.5));',
                '  float v1 = pow(clamp(1.0 - abs(n1 - 0.5) * 2.4, 0.0, 1.0), 5.0);',
                '  float v2 = pow(clamp(1.0 - abs(n2 - 0.5) * 2.4, 0.0, 1.0), 6.0);',
                '  float facing = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);',
                '  float rim = pow(1.0 - facing, 2.2);',
                '  vec3 base = mix(vec3(0.10, 0.16, 0.95), vec3(0.20, 0.72, 1.0), n2);',
                '  vec3 col = base * 0.95;',
                '  col += vec3(0.80, 0.96, 1.0) * (v1 * 1.4 + v2 * 0.9);',
                '  col += vec3(0.45, 0.35, 1.0) * rim * 1.3;',
                '  col += vec3(0.95, 1.0, 1.0) * pow(facing, 3.0) * 0.8;',
                '  float a = clamp(0.80 + rim * 0.35 + v1 * 0.5, 0.0, 1.0);',
                '  gl_FragColor = vec4(col, a);',
                '}'
            ].join('\n')
        });

        plasmaAssets = {
            glowTex: new THREE.CanvasTexture(glowCanvas),
            tailTex: new THREE.CanvasTexture(tailCanvas),
            sphereGeo: new THREE.SphereGeometry(0.30, 22, 16),
            tailGeo: new THREE.PlaneGeometry(0.50, 2.0),
            sphereMat: mat
        };
        plasmaAssets.glowTex.encoding = THREE.sRGBEncoding;
        plasmaAssets.tailTex.encoding = THREE.sRGBEncoding;
        return plasmaAssets;
    }

    function createPlasmaOrb() {
        const A = ensurePlasmaAssets();
        const g = new THREE.Group();

        const tail = new THREE.Mesh(A.tailGeo, new THREE.MeshBasicMaterial({
            map: A.tailTex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending
        }));
        tail.position.y = -1.15;
        tail.renderOrder = 20;

        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: A.glowTex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending
        }));
        glow.scale.set(1.9, 1.9, 1);
        glow.renderOrder = 21;

        const sphere = new THREE.Mesh(A.sphereGeo, A.sphereMat);
        sphere.renderOrder = 22;

        g.add(tail, glow, sphere);
        if (CLASSIC_TOON_ON) {   // קרטון: כדור ברק מצויר במקום הכדור הזוהר
            tail.visible = false; sphere.visible = false;
            glow.material = toonWeaponMat('orb'); glow.scale.set(1.25, 1.25, 1);
        }
        g.userData = {
            sphere, glow,
            seed: Math.random() * 100,
            arcs: Array.from({ length: PLASMA_ARCS }, () => ({ ang: 0, len: 0.6, j: [0, 0, 0], age: 99 }))
        };
        g.visible = false;
        scene.add(g);
        return g;
    }

    function ensurePlasmaLayers() {
        if (plasmaLayers) return plasmaLayers;
        plasmaLayers = [
            createStreamRibbon(0.20, 0x4a5cff, 0.32),   // הילה סגולה-כחולה
            createStreamRibbon(0.085, 0x8fe9ff, 0.80),  // גוף תכלת
            createStreamRibbon(0.032, 0xffffff, 1.0)    // ליבה לבנה דקה
        ];
        return plasmaLayers;
    }

    function updatePlasmaOrbs(time) {
        ensurePlasmaAssets();
        plasmaUniforms.uTime.value = time * 0.001;

        let n = 0;
        const strands = [];
        for (let i = 0; i < bullets.length && n < PLASMA_MAX; i++) {
            const b = bullets[i];
            const d = b.userData;
            if (!d || !d.orb) continue;

            const orb = plasmaPool[n] || (plasmaPool[n] = createPlasmaOrb());
            const od = orb.userData;
            orb.visible = true;
            orb.position.set(b.position.x, b.position.y, 0.3);
            const pulse = 1 + 0.10 * Math.sin(time * 0.022 + od.seed);
            orb.scale.setScalar(pulse);
            od.sphere.rotation.x += 0.06;
            od.sphere.rotation.y += 0.09;
            od.glow.material.opacity = 0.85 + 0.15 * Math.sin(time * 0.05 + od.seed * 2);

            // קשתות חשמל סביב הכדור: מתחדשות בערך כל 3 פריימים, ועוקבות אחרי הכדור בכל פריים.
            for (let a = 0; a < od.arcs.length; a++) {
                const arc = od.arcs[a];
                if (arc.age++ >= 3) {
                    arc.age = 0;
                    arc.ang = Math.random() * Math.PI * 2;
                    arc.len = Math.random() < 0.35 ? 0.95 + Math.random() * 0.35 : 0.55 + Math.random() * 0.3;
                    for (let k = 0; k < 3; k++) arc.j[k] = (Math.random() - 0.5) * 0.22;
                }
                const cx = Math.cos(arc.ang), cy = Math.sin(arc.ang);
                const px = -cy, py = cx;
                const bx = b.position.x, by = b.position.y;
                const r0 = 0.20;
                const pts = [];
                for (let k = 0; k <= 4; k++) {
                    const t = k / 4;
                    const r = r0 + (arc.len - r0) * t;
                    const jit = (k === 0 || k === 4) ? 0 : arc.j[k - 1];
                    pts.push([bx + cx * r + px * jit, by + cy * r + py * jit, k === 4 ? 0.25 : (k === 0 ? 0.7 : 1)]);
                }
                strands.push(pts);
            }
            n++;
        }
        for (let k = n; k < plasmaPool.length; k++) plasmaPool[k].visible = false;

        const layers = ensurePlasmaLayers();
        if (strands.length) layers.forEach(m => fillStreamRibbon(m, strands));
        else layers.forEach(m => { m.visible = false; });
    }

    function hidePlasma() {
        plasmaPool.forEach(o => { o.visible = false; });
        if (plasmaLayers) plasmaLayers.forEach(m => { m.visible = false; });
    }

    function hideLightningStreams() {
        lightningStreams.forEach(st => st.layers.forEach(m => { m.visible = false; }));
        hidePlasma();
    }

    // ניקוי בתחילת/סוף ריצה
    function clearWeaponState() {
        hideLightningStreams();
        clearLaserBolts();
        pendingWeaponHits.length = 0;
        delayedBlasts.length = 0;
        weaponFx.forEach(disposeWeaponFx);
        weaponFx.length = 0;
        hideLaser();
        bfxReset();
    }

    // ==========================================
    // סלעים: צורה מסותתת + צבע לפי כמות החיים
    // ==========================================
    // צבע הסלע מראה כמה הוא "כבד": חול -> חום -> חלודה -> סלע געשי כהה.
    // כשסלע מתפצל, הצאצאים (עם חצי חיים) נעשים בהירים יותר, כך שרואים את הדרגה בלי לקרוא מספרים.
    const ROCK_TIERS = [
        { max: 24,       bottom: [0.20, 0.17, 0.14], top: [0.54, 0.47, 0.38], emissive: 0x24190f },  // חול
        { max: 60,       bottom: [0.17, 0.12, 0.09], top: [0.46, 0.34, 0.25], emissive: 0x2a160b },  // חום
        { max: 120,      bottom: [0.14, 0.08, 0.06], top: [0.48, 0.25, 0.17], emissive: 0x34140a },  // חלודה
        { max: Infinity, bottom: [0.07, 0.06, 0.07], top: [0.30, 0.22, 0.24], emissive: 0x3a1208 }   // געשי
    ];
    const ROCK_FLASH_COLOR = new THREE.Color(0xd9a15a);

    function getRockTier(hp) {
        for (let i = 0; i < ROCK_TIERS.length; i++) {
            if (hp <= ROCK_TIERS[i].max) return ROCK_TIERS[i];
        }
        return ROCK_TIERS[ROCK_TIERS.length - 1];
    }


    // ==========================================
    // סלעים: קוביות אבן חצובות עם הירוגליפים
    // ==========================================
    // טפט לכל פאה של הקובייה (תמונות מ-Gemini, 512 פיקסל): אבן עם הירוגליפים במסגרת ומרכז ריק בשביל המספר.
    // 4 גרסאות לפי חוזק: רגילה, סדקים ירוקים, אדומים, זהובים. stone-glow.jpg = מפת הזוהר של הסדקים (אותם מקומות בכל הגרסאות).
    let stoneBlockTex = null;
    function getStoneBlockTextures() {
        if (stoneBlockTex) return stoneBlockTex;
        const L = new THREE.TextureLoader();
        const load = f => {
            const t = L.load(f);
            t.encoding = THREE.sRGBEncoding;
            t.anisotropy = 2;   // mipmaps (ברירת מחדל): בלי ריצוד כשהקובייה קטנה
            return t;
        };
        stoneBlockTex = {
            faces: [load('stone-face.jpg?v=1'), load('stone-face-green.jpg?v=1'), load('stone-face-red.jpg?v=1'), load('stone-face-gold.jpg?v=1')],
            glow: load('stone-glow.jpg?v=1')
        };
        return stoneBlockTex;
    }
    // ---- קרטון: פאות אבן מצוירות (נוצרות בקוד, בלי קבצי תמונה): אבן חול בגוונים שטוחים, מסגרת חצובה,
    // כמה סימנים חרוטים וסדקים צבעוניים לפי החוזק. קו מתאר חום-כהה כמו בטפט.
    let toonStoneTex = null;
    function getToonStoneTextures() {
        if (toonStoneTex) return toonStoneTex;
        const N = 256, rnd = (a => () => (a = (a * 16807) % 2147483647) / 2147483647)(7);
        const crackCols = [null, '#5fe06a', '#ff5a2e', '#ffc23a'];
        const cracks = [];
        for (let i = 0; i < 3; i++) {   // אותם סדקים בכל הגרסאות
            let x = N * (0.15 + rnd() * 0.7), y = rnd() < 0.5 ? 6 : N - 6; const pts = [[x, y]];
            for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * 60; y += (y < N / 2 ? 1 : -1) * (14 + rnd() * 16); pts.push([x, y]); }
            cracks.push(pts);
        }
        const glyphs = (g) => {   // סימנים חרוטים פשוטים במסגרת (עיגול, עין, זיגזג, משולש)
            const draw = (cx, cy, k) => {
                g.beginPath();
                if (k === 0) g.arc(cx, cy, 7, 0, 6.283);
                else if (k === 1) { g.ellipse(cx, cy, 10, 5, 0, 0, 6.283); g.moveTo(cx + 2.5, cy); g.arc(cx, cy, 2.5, 0, 6.283); }
                else if (k === 2) { g.moveTo(cx - 9, cy + 4); g.lineTo(cx - 3, cy - 4); g.lineTo(cx + 3, cy + 4); g.lineTo(cx + 9, cy - 4); }
                else { g.moveTo(cx, cy - 7); g.lineTo(cx + 7, cy + 6); g.lineTo(cx - 7, cy + 6); g.closePath(); }
                g.stroke();
            };
            const pos = [];
            for (let i = 0; i < 4; i++) { pos.push([42 + i * 57, 24]); pos.push([42 + i * 57, N - 24]); }
            for (let i = 0; i < 2; i++) { pos.push([24, 100 + i * 56]); pos.push([N - 24, 100 + i * 56]); }
            pos.forEach(([x, y], i) => {
                g.strokeStyle = 'rgba(255,240,205,0.55)'; g.lineWidth = 3; g.save(); g.translate(1.5, 1.5); draw(x, y, i % 4); g.restore();
                g.strokeStyle = '#7a5a36'; g.lineWidth = 3; draw(x, y, i % 4);
            });
        };
        const make = (tier, glowOnly) => {
            const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
            if (glowOnly) { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); }
            else {
                g.fillStyle = '#d8b67e'; g.fillRect(0, 0, N, N);                       // אבן חול
                for (let i = 0; i < 14; i++) {                                         // כתמים שטוחים בגוון אחר
                    g.fillStyle = i % 2 ? 'rgba(170,128,80,0.22)' : 'rgba(255,235,190,0.25)';
                    g.beginPath(); g.ellipse(rnd() * N, rnd() * N, 14 + rnd() * 30, 8 + rnd() * 18, rnd() * 3, 0, 6.283); g.fill();
                }
                // מסגרת חצובה: קו כהה למטה-ימין, קו בהיר למעלה-שמאל
                g.lineWidth = 5; g.strokeStyle = '#8c6a40'; g.strokeRect(50, 50, N - 100, N - 100);
                g.lineWidth = 3; g.strokeStyle = '#f6dfae';
                g.beginPath(); g.moveTo(47, N - 47); g.lineTo(47, 47); g.lineTo(N - 47, 47); g.stroke();
                glyphs(g);
                g.lineWidth = 10; g.strokeStyle = '#4a321b'; g.strokeRect(0, 0, N, N);   // קו מתאר בקצה הקובייה
            }
            if (tier > 0) cracks.forEach(pts => {
                g.lineJoin = 'round'; g.lineCap = 'round';
                g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y));
                if (!glowOnly) { g.strokeStyle = '#3a2412'; g.lineWidth = 9; g.stroke(); }
                g.strokeStyle = glowOnly ? '#fff' : crackCols[tier]; g.lineWidth = 4; g.stroke();
            });
            const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 2; return t;
        };
        toonStoneTex = { faces: [0, 1, 2, 3].map(t => make(t, false)), glow: make(1, true) };
        return toonStoneTex;
    }
    let _rockOutlineMat = null;
    function addRockOutline(rock) {   // קו מתאר חום-כהה סביב הקובייה (עותק מנופח שמצויר רק מאחור)
        if (!_rockOutlineMat) {
            _rockOutlineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x2e1d0e).convertSRGBToLinear(), side: THREE.BackSide });
            _rockOutlineMat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(normal) * 0.045;'); };
        }
        const ol = new THREE.Mesh(rock.geometry, _rockOutlineMat);
        ol.castShadow = ol.receiveShadow = false;
        rock.add(ol);
    }
    function getStoneTierIndex(hp) {
        for (let i = 0; i < ROCK_TIERS.length; i++) if (hp <= ROCK_TIERS[i].max) return i;
        return ROCK_TIERS.length - 1;
    }

    // צורות הקובייה מ-Blender (stone-blocks.glb): קובייה מעוגלת ושחוקה, 3 גרסאות. עד שהקובץ נטען - קובייה פשוטה מהקוד.
    let stoneBlockShapes = null;
    function projectBlockUV(geo) {
        // כל משולש מקבל תא בטקסטורה לפי הכיוון שהוא פונה אליו (6 פאות -> 6 תאים); קצוות מעוגלים מקבלים את שולי התא
        const pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
        const a = new THREE.Vector3(), bb = new THREE.Vector3(), cc = new THREE.Vector3(), n = new THREE.Vector3();
        let hx = 0; for (let i = 0; i < pos.count; i++) hx = Math.max(hx, Math.abs(pos.getX(i)), Math.abs(pos.getZ(i)));
        for (let i = 0; i < pos.count; i += 3) {
            a.fromBufferAttribute(pos, i); bb.fromBufferAttribute(pos, i + 1); cc.fromBufferAttribute(pos, i + 2);
            n.subVectors(bb, a).cross(cc.clone().sub(a));
            const ax = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
            const axis = ax[0] >= ax[1] && ax[0] >= ax[2] ? 0 : ax[1] >= ax[2] ? 1 : 2;
            const neg = (axis === 0 ? n.x : axis === 1 ? n.y : n.z) < 0;
            for (let k = 0; k < 3; k++) {
                const p = [pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)];
                // u/v in the face plane, oriented so the carvings stand upright on the side faces
                let U, V;
                if (axis === 1) { U = p[0]; V = neg ? -p[2] : p[2]; }
                else if (axis === 0) { U = neg ? p[2] : -p[2]; V = -p[1]; }
                else { U = neg ? -p[0] : p[0]; V = -p[1]; }
                U = THREE.MathUtils.clamp(U / hx * 0.5 + 0.5, 0, 1); V = THREE.MathUtils.clamp(V / hx * 0.5 + 0.5, 0, 1);
                uv[(i + k) * 2] = U;
                uv[(i + k) * 2 + 1] = 1 - V;
            }
        }
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        return geo;
    }
    if (typeof THREE.GLTFLoader !== 'undefined') {
        new THREE.GLTFLoader().load('stone-blocks.glb?v=1', gltf => {
            const list = [];
            gltf.scene.traverse(o => { if (o.isMesh) list.push(projectBlockUV(o.geometry.toNonIndexed())); });
            if (list.length) stoneBlockShapes = list;
        }, undefined, () => { /* נשארים עם הקובייה מהקוד */ });
    }

    // קובייה עם קצוות משופעים. כל פאה מקבלת תא אחר בטקסטורה; השיפועים מקבלים את שולי התא (השחוקים).
    function createStoneBlockGeometry(size) {
        const h = size * 0.8, cb = h * 0.14, e = h - cb;
        const sx = 0.96 + Math.random() * 0.08, sy = 0.96 + Math.random() * 0.08, sz = 0.96 + Math.random() * 0.08;
        const pts = [];
        // נקודת פינה של פאה: axis = 0/1/2, sign = ±1, (u, v) = ±1 בשני הצירים האחרים
        const P = (axis, sign, u, v) => {
            const p = [0, 0, 0];
            p[axis] = sign * h; p[(axis + 1) % 3] = u * e; p[(axis + 2) % 3] = v * e;
            return new THREE.Vector3(p[0] * sx, p[1] * sy, p[2] * sz);
        };
        const tri = (a, bb, cc) => {
            const n = new THREE.Vector3().subVectors(bb, a).cross(new THREE.Vector3().subVectors(cc, a));
            const mid = new THREE.Vector3().add(a).add(bb).add(cc);
            if (n.dot(mid) < 0) pts.push(a, cc, bb); else pts.push(a, bb, cc);   // תמיד כלפי חוץ
        };
        const quad = (a, bb, cc, d) => { tri(a, bb, cc); tri(a, cc, d); };
        for (let axis = 0; axis < 3; axis++) for (const sign of [-1, 1]) {
            quad(P(axis, sign, -1, -1), P(axis, sign, 1, -1), P(axis, sign, 1, 1), P(axis, sign, -1, 1));   // פאה
        }
        // שיפועים בין כל שתי פאות שכנות
        for (let a1 = 0; a1 < 3; a1++) {
            const a2 = (a1 + 1) % 3, a3 = (a1 + 2) % 3;
            for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
                // פאה a1 בצד s1, הקצה שלה לכיוון ציר a2 בצד s2; וכנ"ל בפאה a2 לכיוון a1
                const fA = w => P(a1, s1, s2, w);          // בפאה a1: u = ציר a2
                const fB = w => P(a2, s2, w, s1);          // בפאה a2: u = ציר a3, v = ציר a1
                quad(fA(-1), fA(1), fB(1), fB(-1));
            }
        }
        // משולשי פינה
        for (const s0 of [-1, 1]) for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
            tri(P(0, s0, s1, s2), P(1, s1, s2, s0), P(2, s2, s0, s1));
        }
        const jit = new Map();
        const chip = v => {
            const key = Math.round(v.x * 997) + ',' + Math.round(v.y * 997) + ',' + Math.round(v.z * 997);
            if (!jit.has(key)) jit.set(key, 1 - Math.random() * 0.07);   // עד 7% פנימה: פינות וקצוות שבורים
            return jit.get(key);
        };
        new Set(pts).forEach(v => v.multiplyScalar(chip(v)));   // כל נקודה פעם אחת (פאה מרובעת משתפת נקודות בין שני משולשים)
        const geo = new THREE.BufferGeometry();
        const pos = new Float32Array(pts.length * 3), uv = new Float32Array(pts.length * 2);
        const tmpN = new THREE.Vector3();
        for (let i = 0; i < pts.length; i += 3) {
            tmpN.subVectors(pts[i + 1], pts[i]).cross(new THREE.Vector3().subVectors(pts[i + 2], pts[i])).normalize();
            const ax = [Math.abs(tmpN.x), Math.abs(tmpN.y), Math.abs(tmpN.z)];
            const axis = ax[0] >= ax[1] && ax[0] >= ax[2] ? 0 : ax[1] >= ax[2] ? 1 : 2;
            for (let k = 0; k < 3; k++) {
                const p = pts[i + k];
                pos[(i + k) * 3] = p.x; pos[(i + k) * 3 + 1] = p.y; pos[(i + k) * 3 + 2] = p.z;
                const arr = [p.x / sx, p.y / sy, p.z / sz];
                const U = arr[(axis + 1) % 3] / h * 0.5 + 0.5, V = arr[(axis + 2) % 3] / h * 0.5 + 0.5;
                uv[(i + k) * 2] = U;
                uv[(i + k) * 2 + 1] = 1 - V;
            }
        }
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geo.computeVertexNormals();   // לא-אינדקסית: נורמל שטוח לכל פאה
        return geo;
    }
    // צבע הזוהר של הסדקים לפי דרגה: רגילה בלי סדקים, אחר כך ירוק, אדום, זהב
    const STONE_GLOW_COLORS = [0, 0x3dff5a, 0xff3a1e, 0xffa830];
    function getStoneCrackGlow(hp) { return STONE_GLOW_COLORS[getStoneTierIndex(hp)]; }

    // צל מגע דינמי לסלעים.
    function createRockContactShadow(rockSize) {
        const shadow = new THREE.Mesh(
            new THREE.CircleGeometry(1.0, 20),
            new THREE.MeshBasicMaterial({
                color: 0x111827,
                transparent: true,
                opacity: 0.18,
                depthWrite: false
            })
        );

        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.012;
        shadow.scale.set(
            rockSize * 0.90,
            rockSize * 0.42,
            1
        );

        scene.add(shadow);
        return shadow;
    }

    // מספר החיים על הסלע: לבן עם קו מתאר כהה כדי שיהיה קריא על כל רקע.
    function drawRockLabel(ctx, hp) {
        ctx.clearRect(0, 0, 128, 128);
        // גודל הגופן מותאם כך שהמספר (כולל המסגרת שלו) תמיד נכנס בריבוע הפנימי של הקובייה, גם 3 ספרות
        ctx.font = 'Bold 64px Rubik, Arial';   // מדידה
        const fit = Math.min(72, 64 * 100 / Math.max(1, ctx.measureText(hp).width));
        ctx.font = `Bold ${Math.floor(fit)}px Rubik, Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 9;
        ctx.strokeStyle = 'rgba(48,30,16,0.95)';
        ctx.strokeText(hp, 64, 66);
        ctx.fillStyle = '#fff4dc';
        ctx.fillText(hp, 64, 66);
    }

    // ==========================================
    // פיזיקת סלעים בסגנון Ball Blast (משחק ההשראה)
    // ==========================================
    // מה נמדד בסרטון של משחק ההשראה:
    //  - הסלעים נכנסים מצד המסך בגובה קבוע (בלי ליפול), ורק אחרי שנכנסו מתחילה הכבידה.
    //  - כל קפיצה מהקרקע מגיעה לאותו גובה בדיוק (בלי איבוד אנרגיה); סלע גדול קופץ גבוה יותר מקטן.
    //  - המהירות האופקית קבועה, והסלעים מוחזרים מקירות המסך.
    //  - סלעים עוברים זה דרך זה (בלי התנגשות ביניהם).
    //  - סלע שנהרס מתפצל לשניים קטנים יותר שנפרדים לשני הצדדים ומקפצים.
    const ROCK_BOUNCE_FRAMES = 74;           // פריימים שלוקח לסלע הגדול לעלות מהקרקע לשיא (~1.2 שנ' ב-60fps). קטן = מהיר יותר
    const ROCK_SPEED_X = 0.040;              // מהירות אופקית קבועה לפריים (יחידות עולם)
    // גודל כל הסלעים ביחס למקור: 1 = כמו קודם, 0.72 = קטנים ב-28% (יותר מקום לתותח להתחמק).
    // הגודל משפיע גם על ההתנגשות, אבל החיים, הקפיצות והפיצול נשארים כמו קודם (מחושבים לפי הגודל המקורי).
    const ROCK_SIZE_SCALE = 0.72;
    const ROCK_CHILD_SCALE = 0.66;           // גודל הסלעים שנוצרים מהפיצול ביחס להורה
    const ROCK_COLLIDE_EACH_OTHER = false;   // true = כמו קודם: סלעים דוחפים זה את זה
    // כמה מגובה המסך (מהקרקע) מגיע שיא הקפיצה של סלע בגודל נתון
    function rockApexFraction(size) {
        return THREE.MathUtils.clamp(0.26 + 0.22 * (size / ROCK_SIZE_SCALE), 0.36, 0.66);
    }
    // כבידה אחת לכל הסלעים (מותאמת לגובה המסך), ומהירות קפיצה קבועה לפי גודל הסלע
    function getRockPhysics(size) {
        const field = Math.max(8, getScreenTopWorldY() - 0.2);
        const bigRise = rockApexFraction(1.75 * ROCK_SIZE_SCALE) * field;
        const g = 2 * bigRise / (ROCK_BOUNCE_FRAMES * ROCK_BOUNCE_FRAMES);
        return { g, bounceVy: Math.sqrt(2 * g * rockApexFraction(size) * field) };
    }
    // פיצול סלע שנהרס לשניים: נוצרים באותה נקודה ונפרדים לשני הצדדים עם קפיצה קטנה כלפי מעלה
    function splitRockIntoChildren(r, data) {
        if (data.isBoss) return;     // הבוס לא מתפרק: הוא מוחלף בפרס
        if (data.size <= 0.9 * ROCK_SIZE_SCALE) return;
        const childHp = Math.max(1, Math.floor(data.maxHp / 2));
        const childSize = data.size * ROCK_CHILD_SCALE;
        const speed = data.speedX || ROCK_SPEED_X;
        spawnRock(r.position.x - 0.3, r.position.y, childHp, childSize, -speed, 0.09, false);
        spawnRock(r.position.x + 0.3, r.position.y, childHp, childSize, speed, 0.09, false);
    }

    function spawnRock(x, y, hp, size, launchVx = null, launchVy = null, entering = false) {
        const tier = getRockTier(hp);
        const geo = stoneBlockShapes ? stoneBlockShapes[Math.floor(Math.random() * stoneBlockShapes.length)].clone().scale(size * 0.8, size * 0.8, size * 0.8)
            : createStoneBlockGeometry(size);
        const mat = CLASSIC_TOON_ON ? new THREE.MeshToonMaterial({   // קרטון: 2 גווני הצללה (אור/צל), סדקים זוהרים
            color: 0xc9b79f, map: getToonStoneTextures().faces[getStoneTierIndex(hp)], gradientMap: toonGradient2(),
            emissiveMap: getStoneCrackGlow(hp) ? getToonStoneTextures().glow : null,
            emissive: getStoneCrackGlow(hp) || 0x3a2614, emissiveIntensity: getStoneCrackGlow(hp) ? 1.6 : 0.35
        }) : new THREE.MeshStandardMaterial({
            color: 0xa89c8c,   // מכהה את הטפט (בתאורת המדבר הוא יצא כמעט לבן)
            map: getStoneBlockTextures().faces[getStoneTierIndex(hp)],
            // קוביות חזקות: סדקים זוהרים (אדום / זהב) כמו בתמונה
            emissiveMap: getStoneCrackGlow(hp) ? getStoneBlockTextures().glow : null,
            roughness: 0.95,
            metalness: 0.0,
            flatShading: !stoneBlockShapes,
            // זוהר חם עדין: מונע מהצד המוצל (מול השקיעה) להפוך לשחור מלא.
            emissive: getStoneCrackGlow(hp) || tier.emissive,
            emissiveIntensity: getStoneCrackGlow(hp) ? 2.4 : 0.5
        });

        const rock = new THREE.Mesh(geo, mat);
        rock.castShadow = true;
        rock.receiveShadow = true;
        rock.position.set(x, y, 0);
        rock.rotation.set(
            Math.random() * 0.6,
            Math.random() * 0.8,
            Math.random() * 0.6
        );

        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        drawRockLabel(ctx, hp);

        const texture = new THREE.CanvasTexture(canvas);
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;

        // המספר במרכז הסלע: בלי depthTest הוא תמיד מצויר מעל הסלע (קודם הוא נבלע בתוכו ולא נראה).
        const spriteMat = new THREE.SpriteMaterial({
            map: texture,
            transparent: true,
            depthTest: false,
            fog: false,          // המספר נשאר בצבע שמנת נקי גם כשהקובייה רחוקה (כמו בתמונה)
            toneMapped: false
        });
        const label = new THREE.Sprite(spriteMat);
        label.scale.set(size * 1.08, size * 1.08, 1);   // קובייה: בגודל הריבוע הפנימי של הטפט   // המספר גדול מעט יחסית לסלע הקטן, כדי להישאר קריא
        label.renderOrder = 20;
        label.position.set(0, 0, size * 0.82);   // על מרכז הפאה הקדמית (לא במרכז הקובייה, שנראה מוזז כשהמצלמה מלמעלה)
        rock.add(label);

        const initVx = launchVx !== null ? launchVx : (Math.random() < 0.5 ? -1 : 1) * ROCK_SPEED_X;
        const phys = getRockPhysics(size);
        rock.userData = {
            hp,
            maxHp: hp,
            size,
            vx: initVx,
            vy: launchVy !== null ? launchVy : 0,
            speedX: Math.abs(initVx),                   // מהירות אופקית קבועה
            g: phys.g,                                  // כבידה
            bounceVy: phys.bounceVy,                    // מהירות הקפיצה מהקרקע (תמיד אותו גובה)
            entering,                                   // נכנס מצד המסך: בלי כבידה ובלי קיר עד שנכנס
            rotX: (Math.random() - 0.5) * 0.012,
            rotY: (Math.random() - 0.5) * 0.014,
            rotZ: 0,                                    // גלגול: מחושב כל פריים לפי המהירות האופקית
            ctx,
            texture,
            hitCooldown: 0,
            flash: 0,                                   // הבהוב קצר בפגיעת כדור (0..1)
            baseEmissive: new THREE.Color(getStoneCrackGlow(hp) || tier.emissive),
            block: true,                                // קוביית אבן
            lean: 0,
            ph: Math.random() * 10,
        };

        rock.userData.contactShadow = createRockContactShadow(size);

        if (CLASSIC_TOON_ON) addRockOutline(rock);
        scene.add(rock);
        rocks.push(rock);
    }

    // ==========================================
    // התנגשות סלע-תותח: הסלע קופץ מהתותח במקום לעבור דרכו
    // ==========================================
    // התותח מורכב מצורות פשוטות (קפסולה לגוף+כיפה, עיגולים לגלגלים ולקנים).
    // הקואורדינטות בצד התותח (לפני CANNON_SCALE): x רוחב, y גובה מעל הקרקע.
    const CANNON_COLLIDERS = [
        { ax: -0.35, ay: 1.45, bx: 0.35, by: 1.45, r: 0.80 }, // גוף + כיפה
        { ax: -WHEEL_X, ay: WHEEL_Y, bx: -WHEEL_X, by: WHEEL_Y, r: 0.62 }, // גלגל שמאל
        { ax: WHEEL_X, ay: WHEEL_Y, bx: WHEEL_X, by: WHEEL_Y, r: 0.62 },   // גלגל ימין
        { ax: -0.37, ay: 2.55, bx: -0.37, by: 2.55, r: 0.20 }, // קנה שמאל
        { ax: 0.37, ay: 2.55, bx: 0.37, by: 2.55, r: 0.20 }    // קנה ימין
    ];
    // התותח המשוריין: אותו גוף וגלגלים (כולל כיסויי הגלגלים), קנים גבוהים יותר
    const ARMORED_COLLIDERS = [
        CANNON_COLLIDERS[0],
        { ax: -WHEEL_X, ay: WHEEL_Y, bx: -WHEEL_X, by: WHEEL_Y, r: 0.70 },
        { ax: WHEEL_X, ay: WHEEL_Y, bx: WHEEL_X, by: WHEEL_Y, r: 0.70 },
        { ax: -0.35, ay: 2.30, bx: -0.35, by: 3.02, r: 0.16 },
        { ax: 0.35, ay: 2.30, bx: 0.35, by: 3.02, r: 0.16 }
    ];

    // אזורי פגיעה של החללית: מותאמים לצורה האמיתית שלה (הגוף, הכיפה והקנים), לא לצורה של התותח הקלאסי.
    const HOVER_COLLIDERS = (function () {
        const S = HV_SIZE, y0 = HV_BASE_Y, bx = HV_BARREL_X * S;
        return [
            { ax: -1.15, ay: y0 + 0.60 * S, bx: 1.15, by: y0 + 0.60 * S, r: 0.85 },          // גוף הצלחת
            { ax: 0, ay: y0 + 1.24 * S + 0.08, bx: 0, by: y0 + 1.24 * S + 0.08, r: 0.62 },    // כיפה
            { ax: -bx, ay: y0 + 1.0 * S, bx: -bx, by: y0 + 2.25 * S, r: 0.32 },               // קנה שמאל
            { ax: bx, ay: y0 + 1.0 * S, bx: bx, by: y0 + 2.25 * S, r: 0.32 }                  // קנה ימין
        ];
    })();

    // ==========================================
    // התנגשות סלע-סלע: הסלעים דוחפים זה את זה
    // ==========================================
    function resolveRockRockCollisions() {
        for (let i = 0; i < rocks.length - 1; i++) {
            const a = rocks[i];
            if (!a || !a.userData) continue;
            const ad = a.userData;
            const ar = ad.size * 0.95;

            for (let j = i + 1; j < rocks.length; j++) {
                const b = rocks[j];
                if (!b || !b.userData) continue;
                const bd = b.userData;
                if (ad.isBoss || bd.isBoss) continue;   // הבוס מרחף: לא מתנגש עם סלעים
                const br = bd.size * 0.95;

                let dx = b.position.x - a.position.x;
                let dy = b.position.y - a.position.y;
                let dist = Math.hypot(dx, dy);
                const minDist = ar + br;

                if (dist >= minDist) continue;

                // אם המרכזים כמעט חופפים, בוחרים כיוון יציב ולא נותנים להם להישאר תקועים.
                if (dist < 1e-4) {
                    const angle = (i * 1.73 + j * 2.41) % (Math.PI * 2);
                    dx = Math.cos(angle);
                    dy = Math.sin(angle);
                    dist = 1;
                }

                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = minDist - dist;

                // מסת משוערת לפי שטח החתך. הסלע הגדול מזיז את הקטן יותר.
                const ma = Math.max(0.35, ar * ar);
                const mb = Math.max(0.35, br * br);
                const invA = 1 / ma;
                const invB = 1 / mb;
                const invSum = invA + invB;

                // קודם מפרידים אותם פיזית, כדי שלא יוכלו להישאר אחד בתוך השני.
                const correction = overlap + 0.008;
                a.position.x -= nx * correction * (invA / invSum);
                a.position.y -= ny * correction * (invA / invSum);
                b.position.x += nx * correction * (invB / invSum);
                b.position.y += ny * correction * (invB / invSum);

                // אחר כך מעבירים תנע לאורך קו ההתנגשות.
                const relVx = bd.vx - ad.vx;
                const relVy = bd.vy - ad.vy;
                const velAlongNormal = relVx * nx + relVy * ny;

                if (velAlongNormal < 0) {
                    const restitution = 0.72;
                    const impulse = -(1 + restitution) * velAlongNormal / invSum;
                    const ix = impulse * nx;
                    const iy = impulse * ny;

                    ad.vx -= ix * invA;
                    ad.vy -= iy * invA;
                    bd.vx += ix * invB;
                    bd.vy += iy * invB;
                }

                // דחיפה קטנה גם במפגש כמעט-סטטי, כדי למנוע "הדבקה".
                if (Math.abs(velAlongNormal) < 0.035) {
                    const separationImpulse = 0.035 / invSum;
                    const sx = separationImpulse * nx;
                    const sy = separationImpulse * ny;
                    ad.vx -= sx * invA;
                    ad.vy -= sy * invA;
                    bd.vx += sx * invB;
                    bd.vy += sy * invB;
                }

                // מעט סיבוב מהפגיעה כדי שההתנגשות תרגיש פיזית ולא כמו החלקה מושלמת.
                const tangent = -relVx * ny + relVy * nx;
                ad.rotZ = THREE.MathUtils.clamp(ad.rotZ - tangent * 0.002, -0.06, 0.06);
                bd.rotZ = THREE.MathUtils.clamp(bd.rotZ + tangent * 0.002, -0.06, 0.06);
            }
        }
    }

    // מחזיר את מהירות הפגיעה (0 אם לא הייתה פגיעה).
    function collideRockWithCannon(rock, cannonVx) {
        const data = rock.userData;
        const s = CANNON_SCALE;
        const cx = cannonGroup.position.x;
        const cy = cannonGroup.position.y;
        const rockR = data.size * 0.95;
        let impact = 0;

        const isHover = activeCannon === 'hover';
        const cols = isHover ? HOVER_COLLIDERS : activeCannon === 'armored' ? ARMORED_COLLIDERS : CANNON_COLLIDERS;
        for (const c of cols) {
            const ax = cx + c.ax * s, ay = cy + c.ay * s;
            const bx = cx + c.bx * s, by = cy + c.by * s;
            const abx = bx - ax, aby = by - ay;
            const len2 = abx * abx + aby * aby;

            let t = len2 > 1e-6
                ? ((rock.position.x - ax) * abx + (rock.position.y - ay) * aby) / len2
                : 0;
            t = THREE.MathUtils.clamp(t, 0, 1);

            let dx = rock.position.x - (ax + abx * t);
            let dy = rock.position.y - (ay + aby * t);
            let dist = Math.hypot(dx, dy);
            const minDist = rockR + c.r * s;
            if (dist >= minDist) continue;

            if (dist < 1e-4) { dx = 0; dy = 1; dist = 1; }
            const nx = dx / dist, ny = dy / dist;

            // דוחפים את הסלע החוצה כדי שלא יישאר בתוך התותח.
            const push = minDist - dist;
            rock.position.x += nx * push;
            rock.position.y += ny * push;

            // קפיצה: מחזירים את רכיב המהירות שלפני המשטח, ביחס לתותח הנע.
            const vn = (data.vx - cannonVx) * nx + data.vy * ny;
            if (vn < 0) {
                const e = isHover ? 0.68 : 0.92;           // החללית דוחפת בעדינות יותר
                let j = -(1 + e) * vn;
                const minKick = isHover ? 0.08 : 0.14;
                if (-e * vn < minKick) j = minKick - vn; // תמיד קפיצה מורגשת, לא "נדבק"
                data.vx += j * nx;
                data.vy += j * ny;

                // נחיתה ישר על הראש: בועטים קצת הצידה כדי שלא יקפוץ אנכית לנצח.
                if (ny > 0.85 && Math.abs(nx) < 0.15) {
                    data.vx += (Math.random() - 0.5) * 0.05;
                }
                data.rotZ = THREE.MathUtils.clamp(data.rotZ - nx * 0.012, -0.05, 0.05);
                impact = Math.max(impact, -vn);
            }
        }
        return impact;
    }

    function spawnToonStar(x, y, z, size, life) {   // כוכב הבזק מצויר קטן (ירייה / פגיעה)
        const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: toonStarTexture(), transparent: true, depthTest: false, toneMapped: false }));
        star.position.set(x, y, z + 0.3); star.renderOrder = 21; star.material.rotation = Math.random() * 1.5;
        star.userData = { type: 'star', life, maxLife: life, s: size };
        scene.add(star); effects.push(star);
    }
    function spawnMuzzleFlash(x, y, z, color = 0xfff1a8) {
        if (CLASSIC_TOON_ON) { spawnToonStar(x, y, z, 0.62, 5); return; }
        const flash = new THREE.Mesh(
            new THREE.SphereGeometry(0.24, 8, 8),
            new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0.95
            })
        );
        flash.position.set(x, y, z);
        flash.scale.set(0.75, 1.8, 0.75);
        flash.userData = {
            type: 'flash',
            life: 5,
            maxLife: 5,
            startScale: 1
        };
        scene.add(flash);
        effects.push(flash);
    }

    function spawnImpactBurst(x, y, z, color = 0xfde68a) {
        if (CLASSIC_TOON_ON) {   // קרטון: כוכב פגיעה קטן ושני ענני אבק
            spawnToonStar(x, y - 0.2, z, 0.75, 7);
            if (dust.cloud) for (let i = 0; i < 2; i++) emit(dust.cloud, x + (Math.random() - 0.5) * 0.4, y - 0.3, z + 0.4, (Math.random() - 0.5) * 1.2, 0.4 + Math.random() * 0.4, 0.2, 0.4, 0.28, 0);
            return;
        }
        const count = 6;
        for (let i = 0; i < count; i++) {
            const particle = new THREE.Mesh(
                new THREE.TetrahedronGeometry(0.08 + Math.random() * 0.06, 0),
                new THREE.MeshBasicMaterial({
                    color,
                    transparent: true,
                    opacity: 1
                })
            );

            particle.position.set(
                x + (Math.random() - 0.5) * 0.16,
                y + (Math.random() - 0.5) * 0.16,
                z + (Math.random() - 0.5) * 0.12
            );

            particle.userData = {
                type: 'particle',
                life: 14 + Math.random() * 7,
                vx: (Math.random() - 0.5) * 0.16,
                vy: 0.04 + Math.random() * 0.12,
                vz: (Math.random() - 0.5) * 0.08,
                spin: (Math.random() - 0.5) * 0.2
            };

            scene.add(particle);
            effects.push(particle);
        }
    }

    // ==========================================
    // חול מהגלגלים בזמן נסיעה (נראה אמיתי):
    // 1) ענני אבק נמוכים ועכורים שמתגלגלים מאחורי הגלגלים, כל ענן מסובב אחרת ובגוון קצת אחר,
    //    מואר מלמעלה וכהה למטה, בצבע של הקרקע במפה.
    // 2) גרגירי חול וגושים קטנים שנזרקים מהצמיג באוויר ונופלים בחזרה (כוח משיכה).
    // שני ציורים בלבד (Points) עם מאגר קבוע של חלקיקים - כמעט בחינם גם בטלפון חלש.
    // ==========================================
    const DUST_N = 72, GRAIN_N = 220, MOTE_N = 26;
    const dust = { color: { value: new THREE.Color(0xb89565) }, last: 0, acc: 0, gacc: 0, cloud: null, grain: null };
    function setDustColorFromImage(img) {
        try { dust.color.value.copy(avgImageColor(img, 0.75, 1.0, 0.78)); } catch (e) { }
    }
    function makeParticlePool(n, extra) {
        const P = { n, next: 0, pos: new Float32Array(n * 3), vel: new Float32Array(n * 3), size: new Float32Array(n), alpha: new Float32Array(n),
            rot: new Float32Array(n), tint: new Float32Array(n), life: new Float32Array(n), max: new Float32Array(n), s0: new Float32Array(n), spin: new Float32Array(n) };
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(P.pos, 3).setUsage(THREE.DynamicDrawUsage));
        ['size', 'alpha', 'rot', 'tint'].forEach(k => geo.setAttribute('a' + k, new THREE.BufferAttribute(P[k], 1).setUsage(THREE.DynamicDrawUsage)));
        P.geo = geo;
        return P;
    }
    function dustTexture() {   // ענן 'עכור' עם מרקם (רעש בכמה שכבות), לא עיגול חלק
        const N = 96, c = document.createElement('canvas'); c.width = c.height = N;
        const g = c.getContext('2d'), id = g.createImageData(N, N), d = id.data;
        const rnd = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
        const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
            return (rnd(xi, yi) * (1 - u) + rnd(xi + 1, yi) * u) * (1 - w) + (rnd(xi, yi + 1) * (1 - u) + rnd(xi + 1, yi + 1) * u) * w; };
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const nx = x / N, ny = y / N;
            let f = 0, amp = 0.5, fr = 4;
            for (let o = 0; o < 4; o++) { f += noise(nx * fr, ny * fr) * amp; amp *= 0.5; fr *= 2; }
            const r = Math.hypot(nx - 0.5, ny - 0.5) * 2;
            const fall = Math.max(0, 1 - r * r * (1.1 - 0.5 * f));
            const a = Math.max(0, Math.min(1, fall * (f * 2.0 - 0.32)));   // יותר ניגודיות: גושים 'פפי' ברורים
            const i = (y * N + x) * 4;
            d[i] = d[i + 1] = d[i + 2] = Math.round(150 + 105 * f);   // בהירות פנימית: כתמים בהירים וכהים בתוך הענן
            d[i + 3] = Math.round(a * 255);
        }
        g.putImageData(id, 0, 0);
        return new THREE.CanvasTexture(c);
    }
    function particleMaterial(tex, grain, mote, toon) {
        return new THREE.ShaderMaterial({
            uniforms: { map: { value: tex }, color: dust.color, scale: { value: 1 } },
            vertexShader: `attribute float asize; attribute float aalpha; attribute float arot; attribute float atint;
                varying float vA; varying float vR; varying float vT; uniform float scale;
                void main() { vA = aalpha; vR = arot; vT = atint; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
                gl_PointSize = max(1.5, asize * scale / -mv.z); }`,
            fragmentShader: `uniform sampler2D map; uniform vec3 color; varying float vA; varying float vR; varying float vT;
                void main() {
                    vec2 p = gl_PointCoord - 0.5;
                    ${mote ? 'float a = smoothstep(0.5, 0.05, length(p)) * vA; vec3 c = mix(color, vec3(1.0, 0.86, 0.6), 0.6) * 1.35 * vT;   // חלקיק אבק מרחף שתופס אור' : grain ? 'float a = smoothstep(0.5, 0.3, length(p)) * vA; vec3 c = color * vT * vec3(0.22, 0.17, 0.12);   // גרגיר כהה וחום-חם בכל מפה' : `
                    float cs = cos(vR), sn = sin(vR);
                    vec2 q = vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y) + 0.5;
                    vec4 t = texture2D(map, q);
                    float a = t.a * vA;
                    ${toon ? 'vec3 tc = mix(color, vec3(1.0, 0.97, 0.9), 0.42) * t.r; if (a < 0.05) discard; gl_FragColor = vec4(tc, a);\n                    #include <encodings_fragment>\n                    return;' : ''}
                    vec3 dc = mix(color, vec3(dot(color, vec3(0.3, 0.55, 0.15))), 0.3) * 1.18;   // אבק באוויר בהיר ופחות רווי מהקרקע
                    vec3 c = dc * vT * t.r * mix(0.7, 1.12, 1.0 - gl_PointCoord.y);   // מואר מלמעלה, כהה למטה`}
                    if (a < 0.008) discard;
                    gl_FragColor = vec4(c, a);
                    #include <encodings_fragment>
                }`,
            transparent: true, depthWrite: false
        });
    }
    function toonPuffTexture() {   // ענן אבק מצויר: כמה עיגולים עם קו מתאר חום, צל בצד התחתון והבהק למעלה
        const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
        const g = c.getContext('2d');
        const blobs = [[0.5, 0.56, 0.27], [0.32, 0.6, 0.19], [0.68, 0.6, 0.2], [0.44, 0.38, 0.2], [0.62, 0.42, 0.16]];
        const pass = (col, dr, ox, oy, k) => { g.fillStyle = col; blobs.forEach(([x, y, r]) => { g.beginPath(); g.arc((x + ox * r) * N, (y + oy * r) * N, (r * k + dr) * N, 0, 6.283); g.fill(); }); };
        pass('rgb(95,95,95)', 0.028, 0, 0, 1);      // קו מתאר
        pass('rgb(190,190,190)', 0, 0, 0, 1);       // צל
        pass('rgb(255,255,255)', 0, -0.13, -0.17, 0.86);   // אור (מוזז למעלה-שמאלה)
        const t = new THREE.CanvasTexture(c); return t;
    }
    // ---- הר הגעש: עשן מצויר שעולה מהלוע וגחלים שנזרקות ממנו. הלוע מצויר בטפט, אז מחשבים איפה הוא
    // נמצא על המסך (לפי החיתוך וההזזה של הטפט) ומציבים את העשן רחוק מאחורי כל הסלעים, בדיוק מעליו.
    const VOLCANO_CRATER = { u: 0.508, v: 0.262 };   // מיקום הלוע בתמונה (0-1, מלמעלה)
    const vfx = { smoke: null, ember: null, acc: 0, eacc: 0, moteCol: { value: new THREE.Color(1.0, 0.86, 0.6) } };
    const _vA = new THREE.Vector3(), _vB = new THREE.Vector3();
    function craterWorld(D, out) {
        const t = wallpaperTex;
        if (!t || !t.image) return false;
        const su = (VOLCANO_CRATER.u - t.offset.x) / t.repeat.x, sv = ((1 - VOLCANO_CRATER.v) - t.offset.y) / t.repeat.y;
        _vA.set(su * 2 - 1, sv * 2 - 1, 0.5).unproject(camera);
        _vB.copy(_vA).sub(camera.position).normalize();
        out.copy(camera.position).addScaledVector(_vB, D);
        return true;
    }
    function initVolcanoFx() {
        vfx.smoke = makeParticlePool(22); vfx.ember = makeParticlePool(40);
        const sm = particleMaterial(toonPuffTexture(), false, false, true);
        sm.uniforms.color = { value: new THREE.Color(0.32, 0.22, 0.27) };
        vfx.smoke.pts = new THREE.Points(vfx.smoke.geo, sm);
        const em = particleMaterial(null, false, true);
        em.uniforms.color = { value: new THREE.Color(1.0, 0.3, 0.02) };
        vfx.ember.pts = new THREE.Points(vfx.ember.geo, em);
        [vfx.smoke, vfx.ember].forEach((P, i) => { P.pts.frustumCulled = false; P.pts.renderOrder = 3 + i; P.pts.userData.keep = true; scene.add(P.pts); });
    }
    const _crater = new THREE.Vector3();
    function updateVolcanoFx(dt, tt) {
        const on = CLASSIC_TOON_ON && builtMapId === 'sand' && !!wallpaperTex;
        if (dust.mote) {   // אבק מרחף -> גחלים כתומות שעולות לאט (רק בהר הגעש)
            dust.mote.pts.material.uniforms.color = on ? vfx.moteColV || (vfx.moteColV = { value: new THREE.Color(1.0, 0.32, 0.04) }) : dust.color;
            if (on) { const M = dust.mote; for (let i = 0; i < M.n; i++) { M.pos[i * 3 + 1] += 0.35 * dt; if (M.pos[i * 3 + 1] > 4.2) M.pos[i * 3 + 1] = 0.2; } }
        }
        if (!on) { if (vfx.smoke) vfx.smoke.pts.visible = vfx.ember.pts.visible = false; return; }
        if (!vfx.smoke) initVolcanoFx();
        const D = 55, H = 2 * D * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
        if (!craterWorld(D, _crater)) return;
        const scl = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
        vfx.smoke.pts.material.uniforms.scale.value = vfx.ember.pts.material.uniforms.scale.value = scl;
        vfx.acc += dt * 2.6;
        while (vfx.acc >= 1) {   // עשן
            vfx.acc -= 1;
            emit(vfx.smoke, _crater.x + (Math.random() - 0.5) * 0.03 * H, _crater.y + 0.01 * H, _crater.z, (0.004 + Math.random() * 0.01) * H, (0.035 + Math.random() * 0.015) * H, 0, 4.5 + Math.random() * 1.5, 0.05 * H, 0);
        }
        vfx.eacc += dt * 7;
        while (vfx.eacc >= 1) {   // גחלים מהלוע
            vfx.eacc -= 1;
            emit(vfx.ember, _crater.x + (Math.random() - 0.5) * 0.05 * H, _crater.y, _crater.z + 0.5, (Math.random() - 0.5) * 0.07 * H, (0.07 + Math.random() * 0.07) * H, 0, 1.6 + Math.random() * 0.8, 0.006 * H + Math.random() * 0.004 * H, 0);
        }
        const S = vfx.smoke; let any = false;
        for (let i = 0; i < S.n; i++) {
            if (S.life[i] <= 0) { S.alpha[i] = 0; continue; }
            any = true; S.life[i] -= dt;
            const t = 1 - Math.max(0, S.life[i]) / S.max[i];
            S.pos[i * 3] += S.vel[i * 3] * dt; S.pos[i * 3 + 1] += S.vel[i * 3 + 1] * dt * (1 - t * 0.4);
            S.rot[i] = S.spin[i] * 0.2;
            S.size[i] = S.s0[i] * (1 + t * 2.6);
            S.alpha[i] = Math.min(1, t * 6) * (t > 0.65 ? (1 - t) / 0.35 : 1);
        }
        S.pts.visible = any;
        const E = vfx.ember; any = false;
        for (let i = 0; i < E.n; i++) {
            if (E.life[i] <= 0) { E.alpha[i] = 0; continue; }
            any = true; E.life[i] -= dt;
            E.vel[i * 3 + 1] -= 0.09 * H * dt;
            E.pos[i * 3] += E.vel[i * 3] * dt; E.pos[i * 3 + 1] += E.vel[i * 3 + 1] * dt;
            E.size[i] = E.s0[i]; E.alpha[i] = Math.min(1, E.life[i] / E.max[i] * 2.5);
        }
        E.pts.visible = any;
        [S, E].forEach(P => { const a = P.geo.attributes; a.position.needsUpdate = a.asize.needsUpdate = a.aalpha.needsUpdate = a.arot.needsUpdate = a.atint.needsUpdate = true; });
    }
    function initDriveDust() {
        dust.cloud = makeParticlePool(DUST_N); dust.grain = makeParticlePool(GRAIN_N);
        [[dust.cloud, false], [dust.grain, true]].forEach(([P, gr]) => {
            P.pts = new THREE.Points(P.geo, particleMaterial(gr ? null : (CLASSIC_TOON ? toonPuffTexture() : dustTexture()), gr, false, !gr && CLASSIC_TOON));
            P.pts.frustumCulled = false; P.pts.renderOrder = gr ? 6 : 5; P.pts.userData.keep = true;
            scene.add(P.pts);
        });
        // אבק מרחף באוויר (קטן, איטי, מנצנץ באור) - עובר גם מעל התותח וגם מעל הרקע ומחבר ביניהם
        const M = dust.mote = makeParticlePool(MOTE_N);
        M.pts = new THREE.Points(M.geo, particleMaterial(null, false, true));
        M.pts.frustumCulled = false; M.pts.renderOrder = 7; M.pts.userData.keep = true;
        for (let i = 0; i < MOTE_N; i++) {
            M.pos[i * 3] = (Math.random() - 0.5) * 13; M.pos[i * 3 + 1] = 0.3 + Math.random() * 3.6; M.pos[i * 3 + 2] = -3 + Math.random() * 7;
            M.vel[i * 3] = 0.05 + Math.random() * 0.12; M.vel[i * 3 + 1] = Math.random() * 6.283; M.vel[i * 3 + 2] = 0.4 + Math.random() * 0.9;
            M.s0[i] = 0.045 + Math.random() * 0.05; M.tint[i] = 0.8 + Math.random() * 0.4; M.size[i] = M.s0[i];
        }
        scene.add(M.pts);
    }
    function emit(P, x, y, z, vx, vy, vz, life, s0, spin) {
        const i = P.next; P.next = (P.next + 1) % P.n;
        P.pos[i * 3] = x; P.pos[i * 3 + 1] = y; P.pos[i * 3 + 2] = z;
        P.vel[i * 3] = vx; P.vel[i * 3 + 1] = vy; P.vel[i * 3 + 2] = vz;
        P.max[i] = P.life[i] = life; P.s0[i] = s0; P.rot[i] = Math.random() * 6.283; P.spin[i] = spin;
        P.tint[i] = 0.82 + Math.random() * 0.26;
    }
    function updateDriveDust(travel) {
        if (!dust.cloud) initDriveDust();
        const now = performance.now(), dt = Math.min(0.05, dust.last ? (now - dust.last) / 1000 : 0.016); dust.last = now;
        if (dt <= 0) return;
        const scl = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
        dust.cloud.pts.material.uniforms.scale.value = dust.grain.pts.material.uniforms.scale.value = dust.mote.pts.material.uniforms.scale.value = scl;
        const speed = Math.abs(travel) / dt, dir = Math.sign(travel), sc = CANNON_SCALE, cx = cannonGroup.position.x;
        if (activeCannon !== 'hover' && speed > 0.8) {
            const k = Math.min(1.6, speed / 6);
            dust.acc += dt * (CLASSIC_TOON ? Math.min(16, speed * 2.6) : Math.min(22, speed * 3.5));
            while (dust.acc >= 1) {   // ענן: נמוך, נזרק אחורה ומתפשט לצדדים, עולה לאט
                dust.acc -= 1;
                const wx = (Math.random() < 0.5 ? -1 : 1) * 1.74 * sc, wz = (Math.random() < 0.5 ? -1 : 1) * 0.72 * sc;
                emit(dust.cloud, cx + wx - dir * 0.4 * sc + (Math.random() - 0.5) * 0.25, 0.05 + Math.random() * 0.1, wz + (Math.random() - 0.5) * 0.4,
                     -dir * (0.4 + Math.random() * 1.0) * k, 0.12 + Math.random() * 0.25, (Math.random() - 0.5) * 0.6,
                     0.7 + Math.random() * 0.5, 0.35 + Math.random() * 0.25, (Math.random() - 0.5) * 1.6);
            }
            dust.gacc += dt * (CLASSIC_TOON ? Math.min(60, speed * 10) : Math.min(220, speed * 40));
            while (dust.gacc >= 1) {   // גרגירים: נזרקים מהחלק האחורי של הצמיג באוויר ונופלים
                dust.gacc -= 1;
                const wx = (Math.random() < 0.5 ? -1 : 1) * 1.74 * sc, wz = (Math.random() < 0.5 ? -1 : 1) * 0.72 * sc;
                emit(dust.grain, cx + wx - dir * (0.1 + Math.random() * 0.45) * sc, 0.04 + Math.random() * 0.3, wz + (Math.random() - 0.5) * 0.7,
                     -dir * (0.5 + Math.random() * 2.0) * k + (Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 1.7, Math.sign(wz) * (0.2 + Math.random() * 1.6),
                     0.45 + Math.random() * 0.4, Math.random() < 0.15 ? 0.11 + Math.random() * 0.05 : 0.05 + Math.random() * 0.045, 0);   // גרגירים כהים קטנים ומעט גושים
                dust.grain.tint[(dust.grain.next + dust.grain.n - 1) % dust.grain.n] = 0.65 + Math.random() * 0.55;
            }
        }
        // ענן
        const C = dust.cloud; let any = false;
        const drag = Math.exp(-2.4 * dt);
        for (let i = 0; i < C.n; i++) {
            if (C.life[i] <= 0) { C.alpha[i] = 0; continue; }
            any = true; C.life[i] -= dt;
            const t = 1 - Math.max(0, C.life[i]) / C.max[i];
            C.vel[i * 3] *= drag; C.vel[i * 3 + 1] = C.vel[i * 3 + 1] * drag + 0.15 * dt; C.vel[i * 3 + 2] *= drag;
            C.pos[i * 3] += C.vel[i * 3] * dt; C.pos[i * 3 + 1] += C.vel[i * 3 + 1] * dt; C.pos[i * 3 + 2] += C.vel[i * 3 + 2] * dt;
            C.rot[i] += C.spin[i] * dt * (1 - t);
            if (CLASSIC_TOON) {   // ענן מצויר: גדל מהר, מחזיק, ובסוף מתכווץ ונעלם (כמו בסרט מצויר)
                C.rot[i] = C.spin[i] * 0.2;
                C.size[i] = (C.s0[i] + 0.95 * Math.sin(Math.min(1, t * 2.2) * 1.571)) * (t > 0.6 ? 1 - (t - 0.6) / 0.4 * 0.75 : 1) * sc;
                C.alpha[i] = t > 0.8 ? (1 - t) / 0.2 : 1;
                continue;
            }
            C.size[i] = (C.s0[i] + Math.sqrt(t) * 1.2) * sc;
            C.alpha[i] = 0.38 * Math.min(1, t * 7) * Math.pow(1 - t, 1.6);
        }
        C.pts.visible = any;
        // גרגירים
        const G = dust.grain; any = false;
        for (let i = 0; i < G.n; i++) {
            if (G.life[i] <= 0) { G.alpha[i] = 0; continue; }
            G.life[i] -= dt;
            G.vel[i * 3 + 1] -= 7.5 * dt;   // כוח משיכה
            G.pos[i * 3] += G.vel[i * 3] * dt; G.pos[i * 3 + 1] += G.vel[i * 3 + 1] * dt; G.pos[i * 3 + 2] += G.vel[i * 3 + 2] * dt;
            if (G.pos[i * 3 + 1] < 0.02) { G.life[i] = 0; G.alpha[i] = 0; continue; }   // נחת על הקרקע
            any = true;
            G.size[i] = G.s0[i] * sc;
            G.alpha[i] = 0.95 * Math.min(1, G.life[i] / G.max[i] * 3);
        }
        G.pts.visible = any;
        // אבק מרחף: נסחף לאט ברוח, עולה ויורד, ומנצנץ כשהוא עובר באור
        const M = dust.mote, tt = now / 1000, camX = camera.position.x;
        for (let i = 0; i < M.n; i++) {
            M.pos[i * 3] += M.vel[i * 3] * dt;
            M.pos[i * 3 + 1] += Math.sin(tt * 0.5 + M.vel[i * 3 + 1]) * 0.08 * dt;
            if (M.pos[i * 3] > camX + 6.5) M.pos[i * 3] -= 13;
            if (M.pos[i * 3] < camX - 6.5) M.pos[i * 3] += 13;
            const tw = 0.5 + 0.5 * Math.sin(tt * M.vel[i * 3 + 2] * 2.2 + M.vel[i * 3 + 1] * 3.0);
            M.alpha[i] = 0.16 + 0.42 * tw * tw;
            M.size[i] = M.s0[i] * sc;
        }
        updateVolcanoFx(dt, tt);
        [C, G, M].forEach(P => { const a = P.geo.attributes; a.position.needsUpdate = a.asize.needsUpdate = a.aalpha.needsUpdate = a.arot.needsUpdate = a.atint.needsUpdate = true; });
    }

    function spawnDustBurst(x, y, z) {
        if (CLASSIC_TOON_ON && dust.cloud) {   // קרטון: ענני אבק מצוירים קטנים במקום כדורים שקופים
            for (let i = 0; i < 4; i++) emit(dust.cloud, x + (Math.random() - 0.5) * 0.6, Math.max(0.15, y - 0.2), z + 0.2, (Math.random() - 0.5) * 1.6, 0.3 + Math.random() * 0.5, 0.2, 0.5 + Math.random() * 0.25, 0.3 + Math.random() * 0.2, 0);
            return;
        }
        const count = 5;
        for (let i = 0; i < count; i++) {
            const dust = new THREE.Mesh(
                new THREE.SphereGeometry(0.10 + Math.random() * 0.08, 7, 7),
                new THREE.MeshBasicMaterial({
                    color: 0xd6b58a,
                    transparent: true,
                    opacity: 0.55
                })
            );

            dust.position.set(
                x + (Math.random() - 0.5) * 0.5,
                Math.max(0.3, y - 0.2 + Math.random() * 0.25),
                z + (Math.random() - 0.5) * 0.22
            );

            dust.userData = {
                type: 'dust',
                life: 16 + Math.random() * 10,
                vx: (Math.random() - 0.5) * 0.06,
                vy: 0.015 + Math.random() * 0.035,
                vz: (Math.random() - 0.5) * 0.035
            };

            scene.add(dust);
            effects.push(dust);
        }
    }

    function updateEffects() {
        for (let i = effects.length - 1; i >= 0; i--) {
            const fx = effects[i];
            const data = fx.userData;
            data.life -= 1;

            if (data.type === 'star') {   // כוכב הפיצוץ המצויר: קופץ לגודל מלא ונעלם
                const p = 1 - data.life / data.maxLife, sc = data.s * Math.min(1, p * 4) * (1 - p * 0.25);
                fx.scale.set(sc, sc, 1); fx.material.opacity = p < 0.6 ? 1 : (1 - p) / 0.4;
            } else if (data.type === 'flash') {
                const progress = 1 - data.life / data.maxLife;
                const scale = 1 + progress * 1.4;
                fx.scale.set(0.75 * scale, 1.8 * scale, 0.75 * scale);
                fx.material.opacity = Math.max(0, data.life / data.maxLife);
            } else {
                fx.position.x += data.vx;
                fx.position.y += data.vy;
                fx.position.z += data.vz;
                data.vy -= 0.0025;
                if (data.spin) {
                    fx.rotation.x += data.spin;
                    fx.rotation.y += data.spin * 0.7;
                }
                if (data.type === 'chunk') { if (fx.position.y < 0.15) { fx.position.y = 0.15; data.vy = Math.abs(data.vy) * 0.35; data.vx *= 0.6; } const k = Math.min(1, data.life / 8); fx.scale.multiplyScalar(k < 1 ? 0.85 : 1); }
                else fx.material.opacity = Math.max(0, data.life / 24);
                if (data.type === 'dust') fx.scale.multiplyScalar(1.015);
            }

            if (data.life <= 0) {
                scene.remove(fx);
                if (fx.material && fx.material.map && data.type === 'star') fx.material.map = null;
                if (fx.geometry) fx.geometry.dispose();
                if (fx.material) fx.material.dispose();
                effects.splice(i, 1);
            }
        }

        // הגנה על מובייל: לא יותר מדי אפקטים בבת אחת.
        if (effects.length > 32) {
            const overflow = effects.length - 32;
            for (let i = 0; i < overflow; i++) {
                const fx = effects.shift();
                scene.remove(fx);
                if (fx.geometry) fx.geometry.dispose();
                if (fx.material) fx.material.dispose();
            }
        }
    }

    function updateRockLabel(rock) {
        drawRockLabel(rock.userData.ctx, rock.userData.hp);
        rock.userData.texture.needsUpdate = true;
    }

    // פיצוץ מצויר: כוכב הבזק, ענני אבק עגולים וחתיכות אבן עם קו מתאר שעפות ונופלות
    let _toonStarTex = null;
    function toonStarTexture() {
        if (_toonStarTex) return _toonStarTex;
        const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
        const star = (r1, r2, n) => { g.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * 6.283 - 1.571, r = i % 2 ? r2 : r1; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.closePath(); };
        star(60, 30, 8); g.fillStyle = '#4a2a10'; g.fill();
        star(54, 26, 8); g.fillStyle = '#ffb22e'; g.fill();
        star(38, 18, 8); g.fillStyle = '#fff3b0'; g.fill();
        _toonStarTex = new THREE.CanvasTexture(c); _toonStarTex.encoding = THREE.sRGBEncoding;
        return _toonStarTex;
    }
    function spawnToonExplosion(x, y, z, size, tierIdx) {
        const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: toonStarTexture(), transparent: true, depthTest: false, toneMapped: false }));
        star.position.set(x, y, z + 0.5); star.renderOrder = 22; star.material.rotation = Math.random() * 1.5;
        star.userData = { type: 'star', life: 12, maxLife: 12, s: size * 2.6 };
        scene.add(star); effects.push(star);
        if (dust.cloud) for (let i = 0; i < 9; i++) {
            const a = i / 9 * 6.283 + Math.random() * 0.4, sp = 1.2 + Math.random() * 1.6;
            emit(dust.cloud, x + Math.cos(a) * size * 0.3, y + Math.sin(a) * size * 0.3, z + 0.3, Math.cos(a) * sp, Math.sin(a) * sp + 0.6, 0.3, 0.55 + Math.random() * 0.3, size * (0.45 + Math.random() * 0.3), 0);
        }
        const cols = [0xd8b67e, 0xc9a06a, 0xb8905c];
        for (let i = 0; i < 7; i++) {
            const k = size * (0.16 + Math.random() * 0.14);
            const ch = new THREE.Mesh(new THREE.DodecahedronGeometry(k, 0), new THREE.MeshToonMaterial({ color: new THREE.Color(cols[i % 3]).convertSRGBToLinear(), gradientMap: toonGradient2() }));
            ch.scale.set(0.8 + Math.random() * 0.5, 0.7 + Math.random() * 0.4, 0.8 + Math.random() * 0.5);
            ch.add(new THREE.Mesh(ch.geometry, _rockOutlineMat || (addRockOutline(new THREE.Mesh(new THREE.BoxGeometry())), _rockOutlineMat)));
            ch.position.set(x + (Math.random() - 0.5) * size * 0.6, y + (Math.random() - 0.5) * size * 0.6, z + 0.2);
            ch.userData = { type: 'chunk', life: 30 + Math.random() * 10, vx: (Math.random() - 0.5) * 0.22, vy: 0.06 + Math.random() * 0.12, vz: Math.random() * 0.06, spin: (Math.random() - 0.5) * 0.4 };
            scene.add(ch); effects.push(ch);
        }
    }
    function removeRock(rock, index) {
        if (rock.userData.isBoss) onBossDefeated(rock);
        else if (CLASSIC_TOON_ON) spawnToonExplosion(rock.position.x, rock.position.y, rock.position.z, rock.userData.size || 1, getStoneTierIndex(rock.userData.maxHp || 1));
        else spawnImpactBurst(rock.position.x, rock.position.y, rock.position.z, 0xfde68a);
        if (rock.position.y < 2.2) {
            spawnDustBurst(rock.position.x, rock.position.y, rock.position.z);
        }

        if (rock.userData.contactShadow) {
            scene.remove(rock.userData.contactShadow);
            if (rock.userData.contactShadow.geometry) {
                rock.userData.contactShadow.geometry.dispose();
            }
            if (rock.userData.contactShadow.material) {
                rock.userData.contactShadow.material.dispose();
            }
            rock.userData.contactShadow = null;
        }

        if (rock.userData.texture) rock.userData.texture.dispose();
        if (rock.geometry) rock.geometry.dispose();
        if (rock.material) rock.material.dispose();
        scene.remove(rock);
        rocks.splice(index, 1);
    }

    let coinTexture = null;
    function getCoinTexture() {
        if (coinTexture) return coinTexture;
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(46, 42, 6, 64, 64, 62);
        grad.addColorStop(0, '#ffe98a'); grad.addColorStop(0.6, '#f2b92a'); grad.addColorStop(1, '#a8680c');
        g.fillStyle = grad; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill();
        g.lineWidth = 5; g.strokeStyle = '#8a5408'; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.stroke();
        g.lineWidth = 3; g.strokeStyle = 'rgba(255,240,170,0.8)'; g.beginPath(); g.arc(64, 64, 57, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#9a5f0a'; g.font = '900 78px Rubik, Arial, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('$', 64, 70);
        coinTexture = new THREE.CanvasTexture(c);
        coinTexture.encoding = THREE.sRGBEncoding;
        return coinTexture;
    }

    // מטבע 3D אמיתי: גוף גלילי עם עובי, חזית/גב עם סימן $, ושפת מתכת.
    // הוא מסתובב סביב ציר Y ולכן רואים את העובי והברק שלו בזמן התנועה.
    function create3DCoin() {
        const group = new THREE.Group();
        const radius = 0.48;
        const thickness = 0.12;

        const edgeMat = new THREE.MeshPhysicalMaterial({
            color: 0xb9790d,
            roughness: 0.22,
            metalness: 0.86,
            clearcoat: 0.35,
            clearcoatRoughness: 0.14
        });

        const faceMat = new THREE.MeshPhysicalMaterial({
            map: getCoinTexture(),
            color: 0xffffff,
            roughness: 0.20,
            metalness: 0.48,
            clearcoat: 0.42,
            clearcoatRoughness: 0.12
        });

        const body = new THREE.Mesh(
            new THREE.CylinderGeometry(radius, radius, thickness, 32, 1, false),
            edgeMat
        );
        body.rotation.x = Math.PI / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        const front = new THREE.Mesh(
            new THREE.CircleGeometry(radius * 0.91, 32),
            faceMat
        );
        front.position.z = thickness * 0.5 + 0.004;
        front.castShadow = true;
        group.add(front);

        const back = new THREE.Mesh(
            new THREE.CircleGeometry(radius * 0.91, 32),
            faceMat
        );
        back.rotation.y = Math.PI;
        back.position.z = -thickness * 0.5 - 0.004;
        back.castShadow = true;
        group.add(back);

        const rim = new THREE.Mesh(
            new THREE.TorusGeometry(radius * 0.91, 0.025, 8, 32),
            edgeMat
        );
        rim.position.z = thickness * 0.5 + 0.009;
        group.add(rim);

        const rimBack = rim.clone();
        rimBack.position.z = -thickness * 0.5 - 0.009;
        rimBack.rotation.y = Math.PI;
        group.add(rimBack);

        group.scale.setScalar(0.92);
        return group;
    }

    function disposeCoin(coin) {
        coin.traverse(child => {
            if (!child.isMesh) return;
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
                if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                else child.material.dispose();
            }
        });
        scene.remove(coin);
    }

    function spawnCoin(x, y) {
        const coin = create3DCoin();
        coin.position.set(x, y, 0.58);
        coin.rotation.y = Math.random() * Math.PI * 2;
        coin.rotation.z = (Math.random() - 0.5) * 0.18;
        coin.userData = {
            vy: -0.04,
            spin: Math.random() * 6,
            bob: Math.random() * Math.PI * 2
        };
        scene.add(coin);
        droppedCoins.push(coin);
    }

    // גובה (בעולם) של קצה המסך העליון במישור הסלעים (z=0) — כדי שסלעים ייכנסו מלמעלה
    // מחוץ למסך ולא יופיעו פתאום באמצע השמיים.
    const _skyRayTmp = new THREE.Vector3();
    function getScreenTopWorldY() {
        camera.updateMatrixWorld(true);
        _skyRayTmp.set(0, 1, 0.5).unproject(camera);
        const origin = camera.position;
        const dir = _skyRayTmp.sub(origin);
        if (Math.abs(dir.z) < 1e-6) return 25;
        const t = (0 - origin.z) / dir.z;
        return origin.y + dir.y * t;
    }

    // ==========================================
    // בוס מרחף: מופיע בכל שלב שמתחלק ב-5. מרחף בחלק העליון של המסך ולא נוגע בתותח (אין לו התנגשות איתו),
    // אבל מפיל סלעים רגילים ויש לו פס חיים ושלושה שלבי קרב (מהיר ומפיל יותר כשהחיים יורדים).
    // הוא סלע לכל דבר בשביל כל סוגי הנשק (כדורים, טילים, ברק, לייזר, פלזמה), ולכן אין צורך בקוד נשק נפרד.
    // ==========================================
    const BOSS_EVERY = 5;                      // בוס בכל שלב שמתחלק במספר הזה
    const BOSS_HP_FACTOR = 12;                 // חיי הבוס = חיי סלע רגיל בשלב הזה x המספר הזה
    const BOSS_SIZE = 2.4 * (0.5 + 0.5 * ROCK_SIZE_SCALE);   // הבוס קטן פחות מהסלעים הרגילים
    const BOSS_MAX_ROCKS = 7;                  // אם כבר יש כל כך הרבה סלעים על המסך, הוא לא מפיל עוד
    const BOSS_DROP_FRAMES = [180, 140, 105];   // כל כמה פריימים הוא מפיל סלע (לפי שלב הקרב)
    let bossRock = null;
    let bossUi = null;

    function ensureBossUI() {
        if (bossUi) return bossUi;
        const style = document.createElement('style');
        style.textContent = `
            #boss-bar{position:fixed;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 86px);
                width:min(66vw,300px);z-index:30;pointer-events:none;opacity:0;transition:opacity .3s;
                font-family:Rubik,system-ui,Arial,sans-serif;text-align:center}
            #boss-bar.on{opacity:1}
            #boss-bar .bb-label{font-weight:900;letter-spacing:.32em;font-size:12px;color:#ff6a4d;text-shadow:0 1px 3px #000;margin-bottom:4px}
            #boss-bar .bb-track{height:14px;border-radius:999px;background:rgba(0,0,0,.55);border:1px solid rgba(255,120,90,.65);
                overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.5)}
            #boss-bar .bb-fill{height:100%;width:100%;background:linear-gradient(90deg,#ff3b2f,#ff9a3c);transition:width .12s linear}
            #boss-banner{position:fixed;left:0;right:0;top:34%;z-index:31;text-align:center;pointer-events:none;opacity:0;
                font-family:Rubik,system-ui,Arial,sans-serif;font-weight:900;font-size:40px;letter-spacing:.12em;color:#ff5a3c;
                text-shadow:0 3px 12px rgba(0,0,0,.75)}
            #boss-banner.show{animation:bossBanner 1.9s ease-out forwards}
            @keyframes bossBanner{0%{opacity:0;transform:scale(.6)}15%{opacity:1;transform:scale(1.08)}70%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.05)}}
        `;
        document.head.appendChild(style);
        const bar = document.createElement('div');
        bar.id = 'boss-bar';
        bar.innerHTML = '<div class="bb-label">BOSS</div><div class="bb-track"><div class="bb-fill"></div></div>';
        const banner = document.createElement('div');
        banner.id = 'boss-banner';
        document.body.appendChild(bar);
        document.body.appendChild(banner);
        bossUi = { bar, fill: bar.querySelector('.bb-fill'), banner, lastPct: -1 };
        return bossUi;
    }

    function showBossBanner(text) {
        const ui = ensureBossUI();
        ui.banner.textContent = text;
        ui.banner.classList.remove('show');
        void ui.banner.offsetWidth;     // מאתחל את האנימציה גם אם הכיתוב כבר הופיע
        ui.banner.classList.add('show');
    }

    function clearBossState() {
        bossRock = null;
        if (bossUi) {
            bossUi.bar.classList.remove('on');
            bossUi.banner.classList.remove('show');
        }
    }

    function updateBossBar(d) {
        if (!bossUi) return;
        const pct = Math.max(0, Math.round(d.hp / d.maxHp * 100));
        if (pct !== bossUi.lastPct) {
            bossUi.lastPct = pct;
            bossUi.fill.style.width = pct + '%';
        }
    }

    function spawnBoss() {
        const ui = ensureBossUI();
        const topY = getScreenTopWorldY();
        const size = BOSS_SIZE;
        const hp = Math.round(rockBaseHp(level) * BOSS_HP_FACTOR);

        spawnRock(0, topY + size + 2, hp, size, 0, 0, false);
        const r = rocks[rocks.length - 1];
        const d = r.userData;
        d.isBoss = true;
        d.vx = 0; d.vy = 0; d.speedX = 0;
        d.rotX = 0; d.rotY = 0;
        d.t = 0;
        d.intro = 0;                                   // 0..1: ירידה מלמעלה המסך
        d.startY = r.position.y;
        d.hoverY = 0.2 + (topY - 0.2) * 0.46;          // קוביית הבוס גבוהה יותר מהסלע הישן: קצת נמוך יותר כדי לא להיכנס מתחת לפס החיים          // גובה הריחוף (מתחת לכרטיסי המידע)
        d.sway = 0;
        d.phase = 0;
        d.dropT = 90;

        // מראה: קוביית אבן גדולה עם הסדקים הזהובים, זוהר אדום-כתום שמתחזק ככל שהבוס נחלש. ללא צל מגע (הוא באוויר).
        r.material.map = getStoneBlockTextures().faces[3];
        r.material.emissiveMap = getStoneBlockTextures().glow;
        r.material.color.setHex(0xb8a48e);
        d.baseEmissive.setHex(BOSS_GLOW);
        r.material.emissive.copy(d.baseEmissive);
        r.material.emissiveIntensity = 1.6;
        r.material.needsUpdate = true;
        if (d.contactShadow) {
            scene.remove(d.contactShadow);
            if (d.contactShadow.geometry) d.contactShadow.geometry.dispose();
            if (d.contactShadow.material) d.contactShadow.material.dispose();
            d.contactShadow = null;
        }

        bfxInit();
        bossRock = r;
        ui.lastPct = -1;
        updateBossBar(d);
        ui.bar.classList.add('on');
        showBossBanner('BOSS');
    }

    function bossDropRocks(r, d, n) {
        for (let i = 0; i < n; i++) {
            if (rocks.length > BOSS_MAX_ROCKS) return;
            const size = (0.95 + Math.random() * 0.45) * ROCK_SIZE_SCALE;
            const hp = Math.max(4, Math.floor(rockBaseHp(level) * (size / ROCK_SIZE_SCALE / 1.2) * 0.7));
            const dir = (i % 2 === 0 ? 1 : -1) * (Math.random() < 0.5 ? 1 : -1);
            spawnRock(
                r.position.x + (Math.random() - 0.5) * d.size,
                r.position.y - d.size * 0.7,
                hp, size, dir * ROCK_SPEED_X, -0.05, false
            );
        }
    }

    function updateBossMotion(r, d) {
        d.t++;
        if (d.intro < 1) {
            d.intro = Math.min(1, d.intro + 1 / 110);
            const e = 1 - Math.pow(1 - d.intro, 3);
            r.position.y = d.startY + (d.hoverY - d.startY) * e;
        } else {
            r.position.y = d.hoverY + Math.sin(d.t * 0.035) * 0.45;
        }
        const amp = Math.max(0.5, screenLimitX - d.size * 0.55);
        d.sway += 0.011 * [1, 1.35, 1.7][d.phase];
        r.position.x = Math.sin(d.sway) * amp;
        // חלש יותר = הסדקים בוערים חזק יותר, פועמים מהר יותר, והקובייה רועדת
        const hurt = 1 - d.hp / d.maxHp;
        const shake = hurt > 0.66 ? (hurt - 0.66) * 0.25 : 0;
        r.rotation.set(Math.sin(d.t * 0.021) * 0.04 + (Math.random() - 0.5) * shake, Math.sin(d.t * 0.013) * 0.08, Math.sin(d.t * 0.017) * 0.04 + (Math.random() - 0.5) * shake);
        if (d.flash <= 0) r.material.emissiveIntensity = 1.5 + hurt * 1.6 + Math.sin(d.t * (0.08 + hurt * 0.25)) * (0.3 + hurt * 0.6);

        // שלבי קרב לפי החיים שנשארו: בכל מעבר הוא מתעצבן ומפיל שני סלעים מיד.
        const frac = d.hp / d.maxHp;
        const ph = frac <= 0.33 ? 2 : (frac <= 0.66 ? 1 : 0);
        if (ph > d.phase) {
            d.phase = ph;
            d.flash = 1;
            bossDropRocks(r, d, 2);
        }
        if (d.intro >= 1) {
            d.dropT--;
            if (d.dropT <= 0) {
                bossDropRocks(r, d, 1);
                d.dropT = BOSS_DROP_FRAMES[d.phase];
            }
        }
        updateBossBar(d);
    }

    // ==========================================================
    // פיצוץ הבוס - רצף קולנועי בשלושה שלבים:
    //  1. טעינה (0.75 שנ'): הבוס נעצר, רועד, מתנפח, הסדקים מלבינים מחום וקרני אור פורצות מהם.
    //  2. פיצוץ: הבזק מסך, גל הדף כפול, כדור אש מ-30 להבות ו-160 ניצוצות. הבוס נעלם בתוך כדור האש (בלי רסיסים).
    //  3. עשן: ענן עשן שעולה ומתפזר, גחלים נופלות.
    // ביצועים: הכל נבנה פעם אחת כשהבוס מופיע (בלי יצירת אובייקטים בזמן הפיצוץ), טקסטורות קנבס קטנות
    // משותפות, ניצוצות בשכבה אחת (Points), בלי אורות חדשים (רק הגברה רגעית של אור קיים).
    // ==========================================================
    const BOSS_GLOW = 0xff3c0c;
    const BFX = { ready: false, active: false, t: 0, x: 0, y: 0, size: 1, ghost: null };
    let camShake = 0;
    function bfxCanvas(n, draw) {
        const c = document.createElement('canvas'); c.width = c.height = n;
        draw(c.getContext('2d'), n);
        const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
    }
    function bfxInit() {
        if (BFX.ready) return;
        BFX.ready = true;
        let seed = 3; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
        // להבה: כתם רך עם "לשונות" רעש
        const fireTex = bfxCanvas(128, (g, n) => {
            for (let k = 0; k < 26; k++) {
                const a = rnd() * 6.28, r = rnd() * n * 0.2, x = n / 2 + Math.cos(a) * r, y = n / 2 + Math.sin(a) * r, rr = n * (0.18 + rnd() * 0.2);
                const gr = g.createRadialGradient(x, y, 0, x, y, rr);
                gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
                g.fillStyle = gr; g.fillRect(0, 0, n, n);
            }
        });
        const smokeTex = bfxCanvas(128, (g, n) => {
            for (let k = 0; k < 34; k++) {
                const a = rnd() * 6.28, r = rnd() * n * 0.22, x = n / 2 + Math.cos(a) * r, y = n / 2 + Math.sin(a) * r, rr = n * (0.12 + rnd() * 0.18), v = 120 + rnd() * 80 | 0;
                const gr = g.createRadialGradient(x, y, 0, x, y, rr);
                gr.addColorStop(0, `rgba(${v},${v},${v},0.5)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
                g.fillStyle = gr; g.fillRect(0, 0, n, n);
            }
        });
        const glowTex = bfxCanvas(64, (g, n) => {
            const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
            gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = gr; g.fillRect(0, 0, n, n);
        });
        const rayTex = bfxCanvas(128, (g, n) => {
            const gr = g.createLinearGradient(0, 0, n, 0);
            gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = gr; g.beginPath(); g.moveTo(0, n * 0.42); g.lineTo(n, n * 0.49); g.lineTo(n, n * 0.51); g.lineTo(0, n * 0.58); g.fill();
        });
        const ringTex = bfxCanvas(256, (g, n) => {
            const gr = g.createRadialGradient(n / 2, n / 2, n * 0.3, n / 2, n / 2, n / 2);
            gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.86, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = gr; g.fillRect(0, 0, n, n);
        });
        const add = (tex, blending, order) => {
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, blending, fog: false }));
            sp.renderOrder = order; sp.visible = false; sp.userData = {}; scene.add(sp); return sp;
        };
        // 8 להבות 'אור' (חיבור אור, הליבה הבוהקת) + 22 להבות 'גוף' (שכבות רגילות - רואים את צורת כדור האש ולא כתם לבן)
        BFX.fire = Array.from({ length: 30 }, (_, i) => { const f = add(fireTex, i < 8 ? THREE.AdditiveBlending : THREE.NormalBlending, i < 8 ? 32 : 31); f.userData.glow = i < 8; return f; });
        BFX.smoke = Array.from({ length: 16 }, () => add(smokeTex, THREE.NormalBlending, 30));
        BFX.rays = Array.from({ length: 10 }, () => { const s = add(rayTex, THREE.AdditiveBlending, 33); s.center.set(0, 0.5); return s; });
        BFX.rings = [add(ringTex, THREE.AdditiveBlending, 34), add(ringTex, THREE.AdditiveBlending, 34)];
        BFX.core = add(glowTex, THREE.AdditiveBlending, 35);
        // ניצוצות: 160 נקודות בשכבה אחת
        const N = 160;
        BFX.sp = { n: N, pos: new Float32Array(N * 3), col: new Float32Array(N * 3), vel: new Float32Array(N * 3), life: new Float32Array(N), max: new Float32Array(N) };
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(BFX.sp.pos, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(BFX.sp.col, 3));
        BFX.sparks = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.22, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false }));
        BFX.sparks.frustumCulled = false; BFX.sparks.renderOrder = 36; BFX.sparks.visible = false; scene.add(BFX.sparks);
        BFX.flash = document.createElement('div');
        Object.assign(BFX.flash.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '6', opacity: '0',
            background: 'radial-gradient(circle at 50% 35%, rgba(255,250,230,1) 0%, rgba(255,190,90,0.85) 35%, rgba(255,110,30,0.4) 70%, rgba(255,80,20,0) 100%)' });
        document.body.appendChild(BFX.flash);
        // קומפילציה מראש: כל החומרים נבנים עכשיו, כדי שלא תהיה קפיצה ברגע הפיצוץ
        const all = [...BFX.fire, ...BFX.smoke, ...BFX.rays, ...BFX.rings, BFX.core, BFX.sparks];
        all.forEach(o => { o.visible = true; });
        try { renderer.compile(scene, camera); } catch (e) { /* ignore */ }
        all.forEach(o => { o.visible = false; });
    }
    function bfxReset() {
        if (!BFX.ready) return;
        BFX.active = false;
        [...BFX.fire, ...BFX.smoke, ...BFX.rays, ...BFX.rings, BFX.core, BFX.sparks].forEach(o => { o.visible = false; });
        if (BFX.ghost) { scene.remove(BFX.ghost); BFX.ghost.geometry.dispose(); BFX.ghost.material.dispose(); BFX.ghost = null; }
        BFX.flash.style.opacity = '0';
        if (BFX.hemiBase != null) { hemiLight.intensity = BFX.hemiBase; BFX.hemiBase = null; }
        camShake = 0;
    }
    function bfxStart(rock) {
        bfxInit();
        bfxReset();
        const d = rock.userData;
        // הגוף של הבוס עובר ל"רוח" שממשיכה לחיות בשלב הטעינה (removeRock לא ימחק אותו)
        const ghost = new THREE.Mesh(rock.geometry, rock.material);
        ghost.position.copy(rock.position); ghost.quaternion.copy(rock.quaternion);
        ghost.castShadow = true;
        rock.geometry = null; rock.material = null;
        scene.add(ghost);
        Object.assign(BFX, { active: true, t: 0, x: rock.position.x, y: rock.position.y, size: d.size, ghost, base: rock.position.clone(), rewarded: false });
        BFX.rays.forEach((r, i) => { r.material.rotation = (i / BFX.rays.length) * 6.28 + Math.random() * 0.5; r.userData.spin = (Math.random() - 0.5) * 0.01; r.userData.len = 0.6 + Math.random() * 0.7; r.material.color.setHex(i % 2 ? 0xffd890 : 0xff8a3a); });
        BFX.hemiBase = hemiLight.intensity;
    }
    function bfxSpark(i, x, y, z, speed, up, life, hot) {
        const s = BFX.sp, a = Math.random() * 6.28, b = (Math.random() - 0.5) * 2;
        s.pos[i * 3] = x; s.pos[i * 3 + 1] = y; s.pos[i * 3 + 2] = z;
        s.vel[i * 3] = Math.cos(a) * speed; s.vel[i * 3 + 1] = Math.sin(a) * speed + up; s.vel[i * 3 + 2] = b * speed * 0.5;
        s.life[i] = s.max[i] = life; s.hot = hot;
    }
    function bfxDetonate() {
        const { x, y, size, ghost } = BFX;
        // הבוס נעלם בתוך כדור האש (בלי רסיסים)
        scene.remove(ghost); ghost.geometry.dispose(); ghost.material.dispose(); BFX.ghost = null;
        // 2) כדור אש
        BFX.fire.forEach((f, i) => {
            const a = Math.random() * 6.28, sp = 0.05 + Math.random() * 0.13, u = f.userData;
            f.position.set(x + Math.cos(a) * size * 0.2, y + Math.sin(a) * size * 0.2, 0.8);
            u.vx = Math.cos(a) * sp; u.vy = Math.sin(a) * sp + 0.03; u.life = u.max = (u.glow ? 22 : 40) + Math.random() * 24; u.s0 = size * (0.6 + Math.random() * 0.5); u.s1 = size * (u.glow ? 1.3 : 1.4 + Math.random() * 1.1);
            f.material.rotation = Math.random() * 6.28; u.rot = (Math.random() - 0.5) * 0.06; u.delay = i < 12 ? 0 : Math.floor(Math.random() * 8);
            f.visible = false;
        });
        // 3) גלי הדף + ליבה
        BFX.rings.forEach((r, i) => { r.position.set(x, y, 0.9); r.userData = { life: 26 + i * 8, max: 26 + i * 8, delay: i * 5, R: size * (4.2 + i * 1.6) }; r.material.color.setHex(i ? 0xff9a40 : 0xfff2d0); r.visible = false; });
        BFX.core.position.set(x, y, 1); BFX.core.userData = { life: 22, max: 22 }; BFX.core.visible = true; BFX.core.material.color.setHex(0xfff6e0);
        // 4) ניצוצות
        for (let i = 0; i < BFX.sp.n; i++) bfxSpark(i, x, y, 0.8, 0.08 + Math.random() * 0.28, 0.05, 40 + Math.random() * 50);
        BFX.sparks.visible = true;
        // 5) עשן (נכנס מעט אחרי האש)
        BFX.smoke.forEach(s => {
            const a = Math.random() * 6.28, r = Math.random() * size * 0.9, u = s.userData;
            s.position.set(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, 0.6);
            u.vx = Math.cos(a) * 0.02; u.vy = 0.012 + Math.random() * 0.02; u.delay = 10 + Math.floor(Math.random() * 14); u.life = u.max = 110 + Math.random() * 60;
            u.s0 = size * 1.2; u.s1 = size * (3 + Math.random() * 1.5); s.material.rotation = Math.random() * 6.28; u.rot = (Math.random() - 0.5) * 0.012;
            s.visible = false;
        });
        // 6) מסך, אור, מצלמה
        BFX.flash.style.transition = 'none'; BFX.flash.style.opacity = '0.95';
        requestAnimationFrame(() => { BFX.flash.style.transition = 'opacity 0.55s ease-out'; BFX.flash.style.opacity = '0'; });
        hemiLight.intensity = BFX.hemiBase + 1.0;
        camShake = 1.7;
        bossReward(x, y, size);
    }
    function updateBossFx() {
        camShake = Math.max(0, camShake - 0.04);
        if (!BFX.active) return;
        BFX.t++;
        const t = BFX.t, CHARGE = 46;
        if (t <= CHARGE && BFX.ghost) {
            // שלב 1: טעינה
            const k = t / CHARGE, g = BFX.ghost, m = g.material;
            const shake = BFX.size * (0.02 + k * k * 0.12);
            g.position.set(BFX.base.x + (Math.random() - 0.5) * shake, BFX.base.y + (Math.random() - 0.5) * shake, BFX.base.z);
            g.scale.setScalar(1 + k * k * 0.14 + Math.sin(t * 0.9) * 0.015 * k);
            m.emissiveIntensity = 2 + k * 9; m.emissive.setHex(BOSS_GLOW).lerp(new THREE.Color(0xfff0c0), k * 0.8);
            m.color.setHex(0xb8a48e).multiplyScalar(1 - k * 0.5);
            BFX.rays.forEach((r, i) => {
                const on = k > i / BFX.rays.length * 0.7;
                r.visible = on;
                if (!on) return;
                r.position.copy(g.position).setZ(1.2);
                r.material.rotation += r.userData.spin;
                const L = BFX.size * (1.2 + k * 4.5) * r.userData.len;
                r.scale.set(L, BFX.size * (0.35 + k * 0.5), 1);
                r.material.opacity = 0.35 + k * 0.65;
            });
            BFX.core.visible = true; BFX.core.position.copy(g.position).setZ(1.1);
            BFX.core.scale.setScalar(BFX.size * (0.8 + k * k * 2.2)); BFX.core.material.opacity = 0.2 + k * 0.5; BFX.core.material.color.setHex(0xffc070);
            camShake = Math.max(camShake, 0.25 + k * 0.6);
            hemiLight.intensity = BFX.hemiBase + k * 0.8;
            if (t % 3 === 0) { const i = (t * 7) % BFX.sp.n; bfxSpark(i, g.position.x, g.position.y, 0.8, 0.05 + Math.random() * 0.08, 0.03, 30); BFX.sparks.visible = true; }
            if (t === CHARGE) { BFX.rays.forEach(r => { r.visible = false; }); bfxDetonate(); }
        }
        if (t > CHARGE) {
            const td = t - CHARGE;
            hemiLight.intensity += (BFX.hemiBase - hemiLight.intensity) * 0.08;
            // ליבה
            const c = BFX.core.userData;
            if (c.life > 0) { c.life--; const k = c.life / c.max; BFX.core.scale.setScalar(BFX.size * (2.0 + (1 - k) * 1.6)); BFX.core.material.opacity = k * k * 0.35; BFX.core.visible = true; }
            else BFX.core.visible = false;
            // אש: לבן -> צהוב -> כתום -> אדום כהה, מתרחבת ומאטה
            BFX.fire.forEach(f => {
                const u = f.userData;
                if (u.delay > 0) { u.delay--; return; }
                if (u.life <= 0) { f.visible = false; return; }
                u.life--; f.visible = true;
                const k = 1 - u.life / u.max;
                u.vx *= 0.93; u.vy = u.vy * 0.93 + 0.0025;
                f.position.x += u.vx; f.position.y += u.vy; f.material.rotation += u.rot;
                f.scale.setScalar(u.s0 + (u.s1 - u.s0) * (1 - Math.pow(1 - k, 3)));
                const col = f.material.color;
                // צבע לפי גיל הלהבה: צהוב-לבן -> כתום -> אדום עמוק. שקיפות נמוכה כדי שהשכבות לא יתלבנו לכתם אחד
                if (u.glow) {
                    if (k < 0.15) col.setRGB(1, 0.9, 0.6); else col.setRGB(1, 0.75 - k * 0.5, 0.3 - k * 0.3);
                } else if (k < 0.18) col.setRGB(1, 0.62, 0.16);                                          // כתום בוהק
                else if (k < 0.5) col.setRGB(1 - (k - 0.18) * 0.6, 0.62 - (k - 0.18) * 1.3, 0.16 - (k - 0.18) * 0.4);   // -> אדום
                else col.setRGB(0.8 - (k - 0.5) * 1.1, 0.2 - (k - 0.5) * 0.3, 0.03 + (k - 0.5) * 0.1);   // -> אדום כהה/עשן
                const peak = u.glow ? 0.32 : 0.9;
                f.material.opacity = (k < 0.12 ? peak : peak * (1 - (k - 0.12) / 0.88));
            });
            // גלי הדף
            BFX.rings.forEach(r => {
                const u = r.userData;
                if (u.delay > 0) { u.delay--; return; }
                if (u.life <= 0) { r.visible = false; return; }
                u.life--; r.visible = true;
                const k = 1 - u.life / u.max;
                r.scale.setScalar(BFX.size + u.R * (1 - Math.pow(1 - k, 2.5)));
                r.material.opacity = (1 - k) * 0.9;
            });
            // עשן
            BFX.smoke.forEach(s => {
                const u = s.userData;
                if (u.delay > 0) { u.delay--; return; }
                if (u.life <= 0) { s.visible = false; return; }
                u.life--; s.visible = true;
                const k = 1 - u.life / u.max;
                s.position.x += u.vx; s.position.y += u.vy; u.vx *= 0.985; s.material.rotation += u.rot;
                s.scale.setScalar(u.s0 + (u.s1 - u.s0) * Math.sqrt(k));
                const dark = 0.16 + k * 0.22;
                s.material.color.setRGB(dark * 1.1, dark, dark * 0.9);
                s.material.opacity = Math.min(1, k * 5) * (1 - k) * 0.95;
            });
            // ניצוצות וגחלים
            const s = BFX.sp; let any = false;
            for (let i = 0; i < s.n; i++) {
                if (s.life[i] <= 0) { s.col[i * 3] = s.col[i * 3 + 1] = s.col[i * 3 + 2] = 0; continue; }
                any = true; s.life[i]--;
                s.vel[i * 3] *= 0.975; s.vel[i * 3 + 1] = s.vel[i * 3 + 1] * 0.975 - 0.006; s.vel[i * 3 + 2] *= 0.975;
                s.pos[i * 3] += s.vel[i * 3]; s.pos[i * 3 + 1] += s.vel[i * 3 + 1]; s.pos[i * 3 + 2] += s.vel[i * 3 + 2];
                if (s.pos[i * 3 + 1] < 0.05) { s.pos[i * 3 + 1] = 0.05; s.vel[i * 3 + 1] *= -0.3; }
                const k = s.life[i] / s.max[i];
                s.col[i * 3] = k * 1.0 + 0.2 * k; s.col[i * 3 + 1] = k * k * 0.85; s.col[i * 3 + 2] = k * k * k * 0.5;
            }
            BFX.sparks.geometry.attributes.position.needsUpdate = true; BFX.sparks.geometry.attributes.color.needsUpdate = true;
            BFX.sparks.visible = any;
            if (td > 220) bfxReset();
        } else {
            // בשלב הטעינה הניצוצות כבר זזים
            const s = BFX.sp;
            for (let i = 0; i < s.n; i++) {
                if (s.life[i] <= 0) { s.col[i * 3] = s.col[i * 3 + 1] = s.col[i * 3 + 2] = 0; continue; }
                s.life[i]--; s.vel[i * 3 + 1] -= 0.004;
                s.pos[i * 3] += s.vel[i * 3]; s.pos[i * 3 + 1] += s.vel[i * 3 + 1];
                const k = s.life[i] / s.max[i]; s.col[i * 3] = k; s.col[i * 3 + 1] = k * 0.75; s.col[i * 3 + 2] = k * 0.3;
            }
            BFX.sparks.geometry.attributes.position.needsUpdate = true; BFX.sparks.geometry.attributes.color.needsUpdate = true;
        }
    }

    function onBossDefeated(rock) {
        bfxStart(rock);   // הפרס (מטבעות, ניקוד, כיתוב) ניתן ברגע הפיצוץ, אחרי שלב הטעינה
        if (bossUi) bossUi.bar.classList.remove('on');
        bossRock = null;
    }
    function bossReward(x, y, size) {
        const d = { size };
        const rock = { position: { x, y } };
        const n = Math.min(30, 12 + level * 2);
        for (let i = 0; i < n; i++) {
            spawnCoin(
                rock.position.x + (Math.random() - 0.5) * d.size * 1.6,
                rock.position.y + (Math.random() - 0.5) * d.size
            );
        }
        score += 150 + level * 20;
        showBossBanner('BOSS DEFEATED');
        if (bossUi) bossUi.bar.classList.remove('on');
        bossRock = null;
    }

    let hasStartedFirstWave = false;
    // רמת קושי: חיים בסיסיים של סלע בשלב (היה 8 + שלב x 6; הורד בכ-25%)
    function rockBaseHp(lv) { return 6 + lv * 4.5; }
    function startNextWave() {
        // לא מתחילים גל חדש עד שכל הסלעים נעלמו.
        if (rocks.length === 0) {
            if (hasStartedFirstWave) { level++; missionOnLevel(level); }
            hasStartedFirstWave = true;

            if (level % BOSS_EVERY === 0) {
                spawnBoss();
                updateUI();
                return;
            }

            const count = Math.min(2 + Math.floor(level / 3), 4);   // פחות סלעים בכל גל (היה עד 5, נוסף אחד כל 2 שלבים)
            // כמו במשחק ההשראה: הסלעים נכנסים מצדי המסך (לסירוגין) בגובה קבוע, ורק אחרי שנכנסו מתחילה הכבידה.
            const topY = getScreenTopWorldY();
            const enterY = 0.2 + (topY - 0.2) * 0.62;
            for (let i = 0; i < count; i++) {
                const size = (0.95 + Math.random() * 0.8) * ROCK_SIZE_SCALE;
                const hp = Math.floor(rockBaseHp(level) * (size / ROCK_SIZE_SCALE / 1.2));
                const side = i % 2 === 0 ? -1 : 1;
                const lane = Math.floor(i / 2);
                const spawnX = side * (screenLimitX + 2.6 + size + lane * (size * 2.6 + 0.6));
                const spawnY = Math.min(enterY, topY - size - 2.5);
                spawnRock(spawnX, spawnY, hp, size, -side * ROCK_SPEED_X * (0.92 + Math.random() * 0.16), 0, true);
            }

            updateUI();
        }
    }

    // ==========================================
    // 9. שליטה וגרירה - מותאמת במיוחד למובייל
    // ==========================================
    // במקום לקשור את התותח ישירות למיקום האצבע על המסך,
    // אנחנו משתמשים בתנועה יחסית: מזיזים את האצבע ->
    // התותח זז באותו כיוון, אבל במהירות נשלטת.
    let isDragging = false;
    let dragPointerId = null;
    let dragStartX = 0;
    let dragStartTargetX = 0;
    let lastPointerX = 0;

    // רגישות תנועת התותח (נשמרת בין משחקים). 1.0 = ברירת מחדל. נשלט מתפריט ההגדרות במסך העצירה.
    const MOVE_SENS_KEY = 'bb3d_move_sens';
    const MOVE_SENS_MIN = 0.5;
    const MOVE_SENS_MAX = 2.0;
    let moveSensMult = (() => {
        const v = parseFloat(localStorage.getItem(MOVE_SENS_KEY));
        return Number.isFinite(v) ? Math.min(MOVE_SENS_MAX, Math.max(MOVE_SENS_MIN, v)) : 1;
    })();

    const TOUCH_DEADZONE = 2.5;
    const TOUCH_SENSITIVITY = 0.016;
    const DESKTOP_SENSITIVITY = 0.020;

    function getPointerSensitivity() {
        return (window.innerWidth <= 768
            ? TOUCH_SENSITIVITY
            : DESKTOP_SENSITIVITY) * moveSensMult;
    }

    function moveCannonByPointer(clientX) {
        const deltaX = clientX - dragStartX;

        if (Math.abs(deltaX) < TOUCH_DEADZONE) {
            return;
        }

        const nextTarget =
            dragStartTargetX +
            deltaX *
            getPointerSensitivity();

        targetX = Math.max(
            -screenLimitX,
            Math.min(
                screenLimitX,
                nextTarget
            )
        );
    }

    const controlSurface = renderer.domElement;

    controlSurface.addEventListener('pointerdown', (e) => {
        if (!isGameStarted || isPaused || isGameOver) return;
        if (awaitingStart) beginRun();

        // רק אצבע אחת / מצביע אחד שולט בתותח.
        if (dragPointerId !== null) return;

        isDragging = true;
        dragPointerId = e.pointerId;
        dragStartX = e.clientX;
        lastPointerX = e.clientX;
        dragStartTargetX = targetX;

        try {
            controlSurface.setPointerCapture(e.pointerId);
        } catch (_) {}

        e.preventDefault();
    }, { passive: false });

    controlSurface.addEventListener('pointermove', (e) => {
        if (!isDragging || e.pointerId !== dragPointerId) return;

        const movementSinceLastFrame =
            e.clientX - lastPointerX;

        // מונע קפיצה במקרה של אירוע pointermove גדול.
        if (Math.abs(movementSinceLastFrame) > 120) {
            dragStartX = e.clientX;
            dragStartTargetX = targetX;
            lastPointerX = e.clientX;
            return;
        }

        moveCannonByPointer(e.clientX);
        lastPointerX = e.clientX;

        e.preventDefault();
    }, { passive: false });

    function endPointerControl(e) {
        if (dragPointerId !== null && e.pointerId !== dragPointerId) {
            return;
        }

        isDragging = false;

        try {
            if (dragPointerId !== null) {
                controlSurface.releasePointerCapture(dragPointerId);
            }
        } catch (_) {}

        dragPointerId = null;
    }

    controlSurface.addEventListener('pointerup', endPointerControl);
    controlSurface.addEventListener('pointercancel', endPointerControl);
    controlSurface.addEventListener('lostpointercapture', () => {
        isDragging = false;
        dragPointerId = null;
    });

    // קו יישור קטן למניעת התנהגות לא צפויה ממגע במכשירים מסוימים.
    controlSurface.addEventListener('contextmenu', (e) => {
        e.preventDefault();
    });

    // ==========================================
    // 10. התחלת משחק והסרת מסך הפתיחה
    // ==========================================
    // ניקוי כל מה שנוצר במהלך ריצה (סלעים, כדורים, מטבעות, אפקטים) ואיפוס המצב — בלי רענון דף.
    function resetRunState() {
        for (let i = rocks.length - 1; i >= 0; i--) {
            const rock = rocks[i];
            const ud = rock.userData;
            if (ud.contactShadow) {
                scene.remove(ud.contactShadow);
                if (ud.contactShadow.geometry) ud.contactShadow.geometry.dispose();
                if (ud.contactShadow.material) ud.contactShadow.material.dispose();
                ud.contactShadow = null;
            }
            rock.children.forEach(child => { if (child.material) child.material.dispose(); });
            if (ud.texture) ud.texture.dispose();
            if (rock.geometry) rock.geometry.dispose();
            if (rock.material) rock.material.dispose();
            scene.remove(rock);
        }
        rocks.length = 0;
        clearBossState();

        bullets.forEach(b => {
            scene.remove(b);
        });
        bullets.length = 0;

        droppedCoins.forEach(disposeCoin);
        droppedCoins.length = 0;

        effects.forEach(fx => {
            scene.remove(fx);
            if (fx.geometry) fx.geometry.dispose();
            if (fx.material) fx.material.dispose();
        });
        effects.length = 0;
        clearWeaponState();

        isDragging = false;
        dragPointerId = null;
        targetX = 0;

        score = 0;
        playerHp = maxHp;
        level = 1;
        hasStartedFirstWave = false;
        cannonRecoil = 0;
        cannonGroup.position.set(0, getCannonBaseY(), 0);
        cannonGroup.userData.previousWheelX = 0;
        cannonGroup.userData.prevColX = 0;
        snapViewToCannon();
    }

    // ריצה חדשה / Restart: הכל עובר מיד למקום ההתחלה - מצלמה, רקע, צל, מתלים.
    // (בלי זה המצלמה והצל נשארו איפה שהתותח היה, והתותח נראה כאילו נגרר למרכז ברגע הלחיצה)
    function snapViewToCannon() {
        camShake = 0;
        camera.position.set(0, CAM_BASE_Y + 0.2, CAM_BASE_Z + 0.2);
        camera.lookAt(0, 2.45, -8.1);
        camera.updateMatrixWorld();
        if (mapUsesWallpaper) panWallpaper();
        cannonShadow.position.x = 0;
        cannonShadowSoft.position.x = 0;
        const M = suspensionMotion;
        M.dip = M.dipV = M.roll = M.rollV = M.pitch = M.pitchV = 0;
        M.prevX = null; M.prevVx = 0; M.rest = false;
        updateSuspensionMotion();
        renderer.shadowMap.needsUpdate = true;   // הצל האמיתי על החול מתעדכן מיד למקום החדש (לא אחרי כמה פריימים)
    }

    function startGame() {
        if (isGameStarted) return;
        isGameStarted = true;
        isGameOver = false;
        pauseBtn.style.display = 'flex';
        setLevelUpVisible(true);

        if (splashScreen) splashScreen.classList.add('hidden');

        resetRunState();
        missionOnRunStart();
        score = 0;
        playerHp = maxHp;
        level = 1;
        hasStartedFirstWave = false;
        cannonRecoil = 0;
        cannonGroup.position.set(0, getCannonBaseY(), 0);
        buildMap(selectedMap);
        updateUI();

        // לפני שהסלעים נכנסים: השחקן יכול לשדרג (אם יש לו מטבעות) או פשוט ללחוץ על המסך כדי להתחיל.
        awaitingStart = true;
        setLevelUpVisible(true);
    }

    if (startBtn) startBtn.addEventListener('click', startGame);

    // ==========================================
    // כפתור עצירה (שלב 1)
    // ==========================================
    const PAUSE_BTN_TOP = 74;   // מרחק מהקצה העליון (px) — לשנות אם מתנגש עם ה-HUD

    const pauseStyle = document.createElement('style');
    pauseStyle.textContent = `
        .pz-btn{position:fixed;right:12px;top:calc(env(safe-area-inset-top,0px) + ${PAUSE_BTN_TOP}px);z-index:55;width:44px;height:44px;
            border-radius:50%;border:2px solid rgba(255,255,255,.6);background:rgba(20,12,22,.55);color:#fff;font-size:18px;
            display:none;align-items:center;justify-content:center;padding:0;touch-action:manipulation}
        .pz-overlay{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(8,4,10,.7);
            font-family:Rubik,system-ui,Arial,sans-serif;direction:ltr;color:#fff}
        .pz-overlay.on{display:flex}
        .pz-box{width:min(86vw,340px);background:linear-gradient(#2c1a30,#150c1a);border:2px solid rgba(255,214,140,.5);
            border-radius:22px;padding:22px 18px;text-align:center}
        .pz-box h2{margin:0 0 6px;font-size:30px;color:#ffd24a}
        .pz-box p{margin:4px 0 10px;font-size:17px}
        .pz-act{display:block;width:100%;margin-top:10px;padding:13px;border:0;border-radius:12px;font:inherit;font-weight:800;font-size:18px;
            color:#3a1d05;background:linear-gradient(#ffe27a,#f0a028)}
        .pz-act.alt{background:rgba(255,255,255,.16);color:#fff}
        .pz-overlay.pz-settings{z-index:75}
        .pz-set-row{margin:14px 0 6px;text-align:left}
        .pz-set-head{display:flex;justify-content:space-between;align-items:baseline;font-size:15px;font-weight:700;margin-bottom:12px}
        .pz-set-head b{color:#ffd24a;font-size:17px;font-variant-numeric:tabular-nums}
        .pz-range{-webkit-appearance:none;appearance:none;display:block;width:100%;height:8px;border-radius:999px;outline:none;margin:0;
            background:linear-gradient(90deg,#f0a028,#ffe27a);touch-action:pan-x}
        .pz-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:30px;height:30px;border-radius:50%;
            background:#fff;border:3px solid #f0a028;box-shadow:0 2px 8px rgba(0,0,0,.55)}
        .pz-range::-moz-range-thumb{width:24px;height:24px;border-radius:50%;background:#fff;border:3px solid #f0a028;box-shadow:0 2px 8px rgba(0,0,0,.55)}
        .pz-set-ends{display:flex;justify-content:space-between;font-size:12px;color:rgba(255,255,255,.6);margin-top:8px}
    `;
    document.head.appendChild(pauseStyle);

    const pauseBtn = document.createElement('button');
    pauseBtn.className = 'pz-btn';
    pauseBtn.textContent = '⏸';
    document.body.appendChild(pauseBtn);

    // ---- כפתור Level Up ירוק: על הקרקע, קרוב למצלמה, מול התותח ----
    const levelStyle = document.createElement('style');
    levelStyle.textContent = `
        .lv-wrap{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 34px);transform:translateX(-50%);z-index:54;
            display:none;align-items:center;gap:10px;padding:7px 8px 7px 8px;border-radius:26px;
            background:linear-gradient(180deg,rgba(52,72,102,.97) 0%,rgba(20,30,46,.98) 100%);
            border:2px solid rgba(170,210,255,.38);
            box-shadow:0 7px 0 rgba(0,0,0,.35),0 14px 26px rgba(0,0,0,.45),inset 0 2px 0 rgba(255,255,255,.20),inset 0 -3px 0 rgba(0,0,0,.35);
            font-family:Rubik,system-ui,Arial,sans-serif;direction:ltr;user-select:none;-webkit-user-select:none;touch-action:manipulation;
            animation:lvIn .5s cubic-bezier(.2,1.35,.4,1) both}
        .lv-wrap::after{content:'';position:absolute;inset:-5px;border-radius:31px;pointer-events:none;
            box-shadow:0 0 22px 3px rgba(130,255,70,.38);animation:lvGlow 1.8s ease-in-out infinite}
        .lv-badge{position:relative;width:58px;height:58px;border-radius:17px;display:flex;flex-direction:column;align-items:center;justify-content:center;
            background:linear-gradient(180deg,#ffe27a 0%,#ffb82e 55%,#e8860f 100%);border:2px solid #fff1b8;
            box-shadow:0 3px 0 #8f520a,inset 0 2px 0 rgba(255,255,255,.7),inset 0 -4px 0 rgba(150,80,0,.25)}
        .lv-cap{font-size:9px;font-weight:900;letter-spacing:1.6px;color:#7a4300;line-height:1;margin-top:1px}
        .lv-num{font-size:27px;font-weight:900;line-height:1;color:#fff;text-shadow:0 2px 0 #9a5a06,0 0 8px rgba(120,60,0,.35)}
        .lv-btn{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;
            min-width:158px;padding:6px 18px 9px;border-radius:19px;border:3px solid #1b6b08;cursor:pointer;
            background:linear-gradient(180deg,#b9ff50 0%,#67d81e 46%,#3fae0e 100%);
            box-shadow:0 5px 0 #14500a,0 9px 14px rgba(0,0,0,.4),inset 0 2px 0 rgba(255,255,255,.7),inset 0 -6px 0 rgba(0,0,0,.18);
            color:#fff;font:inherit;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
        .lv-btn::before{content:'';position:absolute;left:0;right:0;top:0;height:46%;pointer-events:none;
            background:linear-gradient(rgba(255,255,255,.55),rgba(255,255,255,.04));border-radius:16px 16px 60% 60%/16px 16px 14px 14px}
        .lv-btn:active:not(:disabled){transform:translateY(3px);box-shadow:0 2px 0 #14500a,0 5px 10px rgba(0,0,0,.4),inset 0 2px 0 rgba(255,255,255,.7),inset 0 -6px 0 rgba(0,0,0,.18)}
        .lv-btn.can{animation:lvPulse 1.6s ease-in-out infinite}
        .lv-btn:disabled{filter:grayscale(.85) brightness(.85)}
        .lv-shine{position:absolute;top:-25%;left:-60%;width:38%;height:150%;pointer-events:none;transform:skewX(-20deg);
            background:linear-gradient(100deg,transparent,rgba(255,255,255,.8),transparent);animation:lvShine 2.7s ease-in-out infinite;will-change:transform}
        .lv-top{position:relative;display:flex;align-items:center;gap:6px;font-size:12px;font-weight:900;letter-spacing:1.8px;
            color:#0f4a06;text-shadow:0 1px 0 rgba(255,255,255,.55)}
        .lv-top svg{animation:lvBob 1s ease-in-out infinite}
        .lv-price{position:relative;display:flex;align-items:center;gap:7px;font-size:25px;font-weight:900;line-height:1.05;
            text-shadow:0 2px 0 #1b6b08,0 0 7px rgba(0,60,0,.35)}
        .lv-hint{position:fixed;left:50%;top:60%;transform:translate(-50%,-50%);z-index:54;display:none;pointer-events:none;
            color:#fff;font-family:Rubik,system-ui,Arial,sans-serif;font-weight:900;font-size:30px;letter-spacing:4px;white-space:nowrap;
            text-shadow:0 0 16px rgba(255,255,255,.6),0 3px 0 rgba(0,0,0,.6);animation:lvHint 1.3s ease-in-out infinite}
        .lv-burst{position:fixed;z-index:56;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;pointer-events:none;
            border:4px solid #b9ff50;box-shadow:0 0 18px 4px rgba(130,255,70,.7);animation:lvBurst .55s ease-out forwards}
        @keyframes lvIn{0%{opacity:0;transform:translateX(-50%) translateY(46px) scale(.8)}100%{opacity:1;transform:translateX(-50%) translateY(0) scale(1)}}
        @keyframes lvPulse{50%{transform:scale(1.045)}}
        @keyframes lvGlow{50%{opacity:.35}}
        @keyframes lvShine{0%,55%{transform:translateX(0) skewX(-20deg)}100%{transform:translateX(500%) skewX(-20deg)}}
        @keyframes lvBob{50%{transform:translateY(-2px)}}
        @keyframes lvHint{0%,100%{opacity:1;transform:translate(-50%,-50%) scale(1)}50%{opacity:.5;transform:translate(-50%,-50%) scale(1.05)}}
        @keyframes lvBurst{0%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(11)}}`;
    document.head.appendChild(levelStyle);

    const levelWrap = document.createElement('div');
    levelWrap.className = 'lv-wrap';
    levelWrap.innerHTML = `
        <div class="lv-badge"><span class="lv-cap">LEVEL</span><span class="lv-num">1</span></div>
        <button class="lv-btn" type="button">
            <span class="lv-shine"></span>
            <span class="lv-top">
                <svg viewBox="0 0 16 18" width="13" height="15" aria-hidden="true">
                    <path d="M2 8.5l6-6 6 6" fill="none" stroke="#0f4a06" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M2 15l6-6 6 6" fill="none" stroke="#0f4a06" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>LEVEL UP
            </span>
            <span class="lv-price">
                <svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true">
                    <circle cx="12" cy="12" r="11" fill="#b9780a"/>
                    <circle cx="12" cy="12" r="9.2" fill="#ffd84a"/>
                    <path d="M5.2 9.5A7.4 7.4 0 0 1 12 4.6" fill="none" stroke="#fff6c2" stroke-width="1.6" stroke-linecap="round"/>
                    <text x="12" y="16.6" text-anchor="middle" font-size="12.5" font-weight="900" fill="#a06a00" font-family="Rubik,Arial,sans-serif">$</text>
                </svg><span class="lv-cost">0</span>
            </span>
        </button>`;
    document.body.appendChild(levelWrap);
    levelUpUI = {
        wrap: levelWrap,
        lvl: levelWrap.querySelector('.lv-num'),
        btn: levelWrap.querySelector('.lv-btn'),
        cost: levelWrap.querySelector('.lv-cost')
    };
    startHintEl = document.createElement('div');
    startHintEl.className = 'lv-hint';
    startHintEl.textContent = 'TAP TO START';
    document.body.appendChild(startHintEl);
    levelWrap.addEventListener('pointerdown', (e) => e.stopPropagation());
    levelUpUI.btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cost = cannonLevelCost();
        if (coins < cost) return;
        coins -= cost;
        firePowerLvl++;
        fireRateLvl++;
        firePower = firePowerLvl;
        fireRate = 1 + (fireRateLvl - 1) * 0.25;
        localStorage.setItem('bb3d_coins', coins);
        localStorage.setItem('bb3d_upg_power', firePowerLvl);
        localStorage.setItem('bb3d_upg_rate', fireRateLvl);
        updateUI();
        playSound('coin');
        spawnImpactBurst(cannonGroup.position.x, 1.6, 0.5, 0x7ee22a);
        // טבעת ירוקה שמתפשטת ממקום הכפתור
        const br = levelUpUI.btn.getBoundingClientRect();
        const burst = document.createElement('div');
        burst.className = 'lv-burst';
        burst.style.left = (br.left + br.width / 2) + 'px';
        burst.style.top = (br.top + br.height / 2) + 'px';
        document.body.appendChild(burst);
        setTimeout(() => burst.remove(), 600);
        beginRun();   // שדרוג = התחלת הריצה
    });
    refreshLevelUpBtn();

    // ---- Inventory: כפתור פתיחה + מסך כרטיסים + חלון פרטים ----
    const invStyle = document.createElement('style');
    invStyle.textContent = `
        .inv-open{flex:none;display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:12px;border-radius:16px;
            border:2px solid rgba(250,204,21,.55);background:linear-gradient(180deg,rgba(250,204,21,.24),rgba(250,204,21,.08));
            color:#fde047;font-size:16px;font-weight:900;letter-spacing:2px;cursor:pointer;box-shadow:0 4px 0 rgba(0,0,0,.35)}
        .inv-open:active{transform:scale(.97)}
        .inv-open span{font-size:20px;letter-spacing:0}
        .inv-screen{position:fixed;inset:0;z-index:120;display:none;flex-direction:column;color:#fff;font-family:Rubik,system-ui,Arial,sans-serif;direction:ltr;
            background:radial-gradient(120% 70% at 50% 0%,#46321b 0%,#1c130b 55%,#0d0804 100%)}
        .inv-top{flex:none;display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top,0px) + 12px) 14px 12px;border-bottom:1px solid rgba(250,204,21,.25)}
        .inv-back{width:42px;height:42px;border-radius:14px;border:2px solid rgba(250,204,21,.55);background:rgba(250,204,21,.12);color:#fde047;font-size:24px;font-weight:900;line-height:1;cursor:pointer}
        .inv-title{flex:1;text-align:center;font-weight:900;font-size:22px;letter-spacing:4px;color:#fde047;text-shadow:0 2px 0 rgba(0,0,0,.55)}
        .inv-coins{display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);font-weight:800;color:#fde047;font-size:15px}
        .inv-scroll,.inv-scroll *{touch-action:pan-y}
        .inv-scroll{flex:1;min-height:0;overflow-y:auto;padding:14px 14px calc(env(safe-area-inset-bottom,0px) + 28px);scrollbar-width:none;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
        .inv-scroll::-webkit-scrollbar{display:none}
        .inv-sec-title{margin:4px 0 10px;padding:7px 14px;border-radius:10px;background:linear-gradient(90deg,rgba(250,204,21,.28),rgba(250,204,21,0));font-weight:900;font-size:13px;letter-spacing:3px}
        .inv-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:20px}
        .inv-card{position:relative;aspect-ratio:1/1.18;border-radius:16px;border:2px solid rgba(255,255,255,.16);padding:0;overflow:hidden;
            display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;color:#fff;cursor:pointer;
            background:linear-gradient(180deg,rgba(255,255,255,.11),rgba(255,255,255,.03));box-shadow:0 5px 0 rgba(0,0,0,.38)}
        .inv-card:active{transform:scale(.96)}
        .inv-glow{position:absolute;inset:0;background:radial-gradient(70% 55% at 50% 38%,var(--c),transparent 72%);opacity:.40;pointer-events:none}
        .inv-ico{position:relative;font-size:32px;line-height:1;filter:drop-shadow(0 3px 0 rgba(0,0,0,.45))}
        .inv-name{position:relative;font-size:10.5px;font-weight:800;text-align:center;padding:0 4px;line-height:1.1}
        .inv-card.equipped{border-color:#4ade80;box-shadow:0 0 0 2px rgba(74,222,128,.35),0 5px 0 rgba(0,0,0,.38)}
        .inv-card.locked{background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(0,0,0,.30))}
        .inv-card.locked .inv-ico{filter:grayscale(.9) brightness(.65)}
        .inv-card.locked .inv-glow{opacity:.12}
        .inv-check{position:absolute;top:7px;left:7px;width:22px;height:22px;border-radius:50%;display:none;align-items:center;justify-content:center;
            background:#22c55e;border:2px solid #bbf7d0;color:#fff;font-size:13px;font-weight:900}
        .inv-stars{position:relative;font-size:9px;letter-spacing:.5px;color:#fde047;line-height:1}
        .inv-stars u{text-decoration:none;color:rgba(255,255,255,.22)}
        .inv-price{position:relative;display:none;align-items:center;padding:2px 7px;border-radius:999px;background:rgba(0,0,0,.6);
            border:1px solid rgba(250,204,21,.55);font-size:10px;font-weight:800;color:#fde047}
        .inv-price.no{color:#fca5a5;border-color:rgba(248,113,113,.55)}
        .inv-detail{position:fixed;inset:0;z-index:130;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.66);
            font-family:Rubik,system-ui,Arial,sans-serif;direction:ltr}
        .inv-panel{position:relative;width:min(90vw,380px);padding:16px 16px 18px;border-radius:24px;color:#fff;
            background:linear-gradient(180deg,#3d2c19,#1d140c);border:2px solid rgba(250,204,21,.5);box-shadow:0 18px 50px rgba(0,0,0,.65);
            animation:invPop .25s cubic-bezier(.2,1.3,.4,1) both}
        .inv-x{position:absolute;top:10px;right:10px;width:34px;height:34px;border-radius:12px;background:#ef4444;border:2px solid #fecaca;color:#fff;font-weight:900;font-size:16px;cursor:pointer}
        .inv-head{display:flex;align-items:center;gap:12px;margin-bottom:12px;padding-right:40px}
        .inv-bigico{flex:none;width:72px;height:72px;border-radius:18px;display:flex;align-items:center;justify-content:center;font-size:42px;
            background:radial-gradient(circle at 50% 40%,var(--c),rgba(0,0,0,.4));border:2px solid rgba(255,255,255,.28)}
        .inv-dname{font-size:22px;font-weight:900;line-height:1.1}
        .inv-dtag{margin-top:3px;font-size:11px;font-weight:800;letter-spacing:2px;color:#fde047}
        .inv-desc{font-size:14px;line-height:1.45;color:#e7e5e4;margin-bottom:12px}
        .inv-stats{display:grid;gap:6px;margin-bottom:14px}
        .inv-stat{display:grid;grid-template-columns:64px 1fr;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#d6d3d1}
        .inv-bar{display:flex;gap:4px}
        .inv-bar i{flex:1;height:9px;border-radius:5px;background:rgba(255,255,255,.13)}
        .inv-bar i.on{background:linear-gradient(#fde047,#f59e0b)}
        .inv-action{width:100%;padding:13px;border-radius:16px;border:3px solid;font-size:18px;font-weight:900;letter-spacing:1px;color:#fff;cursor:pointer;font-family:inherit}
        .inv-star-row{display:flex;align-items:center;gap:8px;padding:6px 9px;border-radius:10px;background:rgba(255,255,255,.05);font-size:12.5px;color:#a8a29e}
        .inv-star-row b{flex:none;min-width:30px;color:#78716c;font-weight:900}
        .inv-star-row span{flex:1;line-height:1.25}
        .inv-star-row em{flex:none;font-style:normal;font-size:12px}
        .inv-star-row.on{background:rgba(250,204,21,.13);color:#fff}
        .inv-star-row.on b{color:#fde047}
        .inv-star-row.next{outline:1px dashed rgba(167,139,250,.8);color:#e9e4ff}
        .inv-upgrade{display:none;width:100%;margin-top:10px;padding:11px;border-radius:16px;border:3px solid #3b2a8f;font-size:15px;font-weight:900;letter-spacing:1px;
            color:#fff;cursor:pointer;font-family:inherit;background:linear-gradient(#b79bff,#6d4be0);box-shadow:0 4px 0 #2a1d6b;text-shadow:0 2px 0 rgba(0,0,0,.35)}
        .inv-upgrade:active:not(:disabled){transform:translateY(2px)}
        .inv-upgrade.no,.inv-upgrade:disabled{background:linear-gradient(#9aa4ad,#6d767e);border-color:#4a525a;box-shadow:0 4px 0 #3a4046;text-shadow:none}
        .inv-upgrade.max{background:linear-gradient(#ffe27a,#f59e0b);border-color:#92560a;box-shadow:0 4px 0 #6b3d06;color:#4a2800;text-shadow:none}
        .inv-action:active:not(:disabled){transform:translateY(2px)}
        .inv-action.buy{background:linear-gradient(#b9ff50,#4fb512);border-color:#1f6a0a;box-shadow:0 5px 0 #14500a;text-shadow:0 2px 0 rgba(0,0,0,.4)}
        .inv-action.equip{background:linear-gradient(#ffe27a,#f59e0b);border-color:#92560a;box-shadow:0 5px 0 #6b3d06;color:#4a2800}
        .inv-action.done,.inv-action:disabled{background:linear-gradient(#9aa4ad,#6d767e);border-color:#4a525a;box-shadow:0 5px 0 #3a4046;color:#eef0f2;text-shadow:none}
        @keyframes invPop{0%{opacity:0;transform:scale(.88) translateY(18px)}100%{opacity:1;transform:none}}`;
    document.head.appendChild(invStyle);

    const invScreen = document.createElement('div');
    invScreen.className = 'inv-screen';
    invScreen.innerHTML = `
        <div class="inv-top">
            <button class="inv-back" type="button" aria-label="Back">‹</button>
            <div class="inv-title">INVENTORY</div>
            <div class="inv-coins">🪙 <span class="inv-coins-val">0</span></div>
        </div>
        <div class="inv-scroll">
            <div class="inv-sec-title">CANNONS</div>
            <div class="inv-grid" data-sec="cannon"></div>
            <div class="inv-sec-title">WEAPONS</div>
            <div class="inv-grid" data-sec="weapon"></div>
        </div>`;
    document.body.appendChild(invScreen);

    const invDetail = document.createElement('div');
    invDetail.className = 'inv-detail';
    invDetail.innerHTML = `
        <div class="inv-panel">
            <button class="inv-x" type="button" aria-label="Close">✕</button>
            <div class="inv-head">
                <div class="inv-bigico"></div>
                <div><div class="inv-dname"></div><div class="inv-dtag"></div></div>
            </div>
            <div class="inv-desc"></div>
            <div class="inv-stats"></div>
            <button class="inv-action" type="button"></button>
            <button class="inv-upgrade" type="button"></button>
        </div>`;
    document.body.appendChild(invDetail);

    const invCards = [];
    INV_ITEMS.forEach(item => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'inv-card';
        el.style.setProperty('--c', item.color);
        el.innerHTML = '<span class="inv-glow"></span><span class="inv-ico">' + item.icon + '</span><span class="inv-name">' + item.name +
            '</span>' + (item.stars ? '<span class="inv-stars"></span>' : '') + '<span class="inv-check">✓</span><span class="inv-price"></span>';
        invScreen.querySelector('[data-sec="' + item.kind + '"]').appendChild(el);
        invCards.push({ item, el, check: el.querySelector('.inv-check'), price: el.querySelector('.inv-price'), stars: el.querySelector('.inv-stars') });
        el.addEventListener('click', () => {
            invOpenKey = item.kind + ':' + item.id;
            invDetail.style.display = 'flex';
            renderInvDetail();
        });
    });

    invUI = {
        screen: invScreen,
        coins: invScreen.querySelector('.inv-coins-val'),
        cards: invCards,
        detail: {
            panel: invDetail.querySelector('.inv-panel'),
            ico: invDetail.querySelector('.inv-bigico'),
            name: invDetail.querySelector('.inv-dname'),
            tag: invDetail.querySelector('.inv-dtag'),
            desc: invDetail.querySelector('.inv-desc'),
            stats: invDetail.querySelector('.inv-stats'),
            action: invDetail.querySelector('.inv-action'),
            upgrade: invDetail.querySelector('.inv-upgrade')
        }
    };

    function closeInvDetail() {
        invOpenKey = null;
        invDetail.style.display = 'none';
    }
    invDetail.addEventListener('click', (e) => { if (e.target === invDetail) closeInvDetail(); });
    invDetail.querySelector('.inv-x').addEventListener('click', closeInvDetail);
    invUI.detail.upgrade.addEventListener('click', () => {
        const item = INV_ITEMS.find(i => (i.kind + ':' + i.id) === invOpenKey);
        if (item && item.stars) upgradeWeaponStar(item.id);
    });
    invUI.detail.action.addEventListener('click', () => {
        const item = INV_ITEMS.find(i => (i.kind + ':' + i.id) === invOpenKey);
        if (item) invAct(item);
    });
    invScreen.querySelector('.inv-back').addEventListener('click', () => {
        closeInvDetail();
        invScreen.style.display = 'none';
    });
    const invOpenBtn = document.getElementById('inventory-btn');
    if (invOpenBtn) {
        invOpenBtn.addEventListener('click', () => {
            invScreen.style.display = 'flex';
            refreshInventory();
        });
    }
    refreshInventory();

    const pauseOverlay = document.createElement('div');
    pauseOverlay.className = 'pz-overlay';
    pauseOverlay.innerHTML = `
        <div class="pz-box">
            <h2>Paused</h2>
            <p>Score: <b id="pz-score">0</b></p>
            <button class="pz-act" data-act="resume">▶ Resume</button>
            <button class="pz-act alt" data-act="restart">↻ Restart</button>
            <button class="pz-act alt" data-act="settings">Settings</button>
            <button class="pz-act alt" data-act="menu">Menu</button>
        </div>`;
    document.body.appendChild(pauseOverlay);

    // ---- הגדרות (נפתח ממסך העצירה): רגישות תנועת התותח ----
    const settingsOverlay = document.createElement('div');
    settingsOverlay.className = 'pz-overlay pz-settings';
    settingsOverlay.innerHTML = `
        <div class="pz-box">
            <h2>Settings</h2>
            <div class="pz-set-row">
                <div class="pz-set-head"><span>Cannon sensitivity</span><b id="pz-sens-val">1.00x</b></div>
                <input id="pz-sens" class="pz-range" type="range" min="${MOVE_SENS_MIN}" max="${MOVE_SENS_MAX}" step="0.05" value="1">
                <div class="pz-set-ends"><span>Slower</span><span>Faster</span></div>
            </div>
            <button class="pz-act alt" data-act="sens-reset">Reset</button>
            <button class="pz-act" data-act="settings-back">← Back</button>
        </div>`;
    document.body.appendChild(settingsOverlay);

    const sensSlider = settingsOverlay.querySelector('#pz-sens');
    const sensValueEl = settingsOverlay.querySelector('#pz-sens-val');
    function applyMoveSens(v, save) {
        moveSensMult = Math.min(MOVE_SENS_MAX, Math.max(MOVE_SENS_MIN, v));
        sensSlider.value = moveSensMult;
        sensValueEl.textContent = moveSensMult.toFixed(2) + 'x';
        if (save) localStorage.setItem(MOVE_SENS_KEY, moveSensMult);
    }
    applyMoveSens(moveSensMult, false);
    sensSlider.addEventListener('input', () => applyMoveSens(parseFloat(sensSlider.value), true));
    settingsOverlay.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        if (b.dataset.act === 'settings-back') settingsOverlay.classList.remove('on');
        else if (b.dataset.act === 'sens-reset') applyMoveSens(1, true);
    });

    function setPaused(p) {
        if (!isGameStarted || isGameOver) return;
        isPaused = p;
        if (p) {
            // משחררים שליטה כדי שהתותח לא "ייתקע" בגרירה.
            isDragging = false;
            dragPointerId = null;
            localStorage.setItem('bb3d_coins', coins);
            document.getElementById('pz-score').textContent = score;
            pauseOverlay.classList.add('on');
        } else {
            pauseOverlay.classList.remove('on');
        }
    }

    pauseBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); setPaused(true); });
    // ---- מסך Game Over (במקום alert + רענון דף) ----
    const gameOverOverlay = document.createElement('div');
    gameOverOverlay.className = 'pz-overlay';
    gameOverOverlay.innerHTML = `
        <div class="pz-box">
            <h2>Game Over</h2>
            <p>Score: <b data-go="score">0</b></p>
            <p>Best: <b data-go="best">0</b></p>
            <p data-go="record" style="display:none;color:#ffd24a;font-weight:800">🏆 New best!</p>
            <p data-go="gap" style="display:none;color:#ffd24a;font-weight:800"></p>
            <div class="go-stats">
                <div><span>Rocks</span><b data-go="rocks">0</b></div>
                <div><span>Coins</span><b data-go="coins">+0</b></div>
                <div><span>Level</span><b data-go="level">1</b></div>
            </div>
            <div class="go-card" data-go="goal"></div>
            <div class="go-card" data-go="mission"></div>
            <button class="pz-act" data-act="again">↻ Play again</button>
            <button class="pz-act alt" data-act="menu">Menu</button>
        </div>`;
    document.body.appendChild(gameOverOverlay);

    const goScoreEl = gameOverOverlay.querySelector('[data-go="score"]');
    const goBestEl = gameOverOverlay.querySelector('[data-go="best"]');
    const goRecordEl = gameOverOverlay.querySelector('[data-go="record"]');

    function triggerGameOver() {
        isGameOver = true;
        clearBossState();
        hideLaser();
        isDragging = false;
        dragPointerId = null;

        const isNewBest = score > bestScore;
        if (isNewBest) {
            bestScore = score;
            localStorage.setItem('bb3d_best', bestScore);
        }
        localStorage.setItem('bb3d_coins', coins);

        pauseBtn.style.display = 'none';
        setLevelUpVisible(false);
        goScoreEl.textContent = score;
        goBestEl.textContent = bestScore;
        goRecordEl.style.display = isNewBest ? 'block' : 'none';
        missionOnRunEnd(true);
        fillGameOverExtras(isNewBest);
        gameOverOverlay.classList.add('on');
        updateUI();
    }

    // התחלת ריצה חדשה מיד, בלי לחזור למסך הפתיחה.
    function restartRun() {
        pauseOverlay.classList.remove('on');
        gameOverOverlay.classList.remove('on');
        isPaused = false;
        isGameStarted = false;
        isGameOver = false;
        localStorage.setItem('bb3d_coins', coins);
        startGame();
    }

    // חזרה למסך הפתיחה (חנות, שדרוגים, בחירת תותח).
    function returnToMenu() {
        pauseOverlay.classList.remove('on');
        gameOverOverlay.classList.remove('on');
        isPaused = false;
        isGameStarted = false;
        isGameOver = false;
        pauseBtn.style.display = 'none';
        setLevelUpVisible(false);
        resetRunState();
        missionOnRunEnd(false);
        localStorage.setItem('bb3d_coins', coins);
        if (splashScreen) splashScreen.classList.remove('hidden');
        updateUI();
    }

    function handleOverlayAction(e) {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        const act = b.dataset.act;
        if (act === 'resume') setPaused(false);
        else if (act === 'restart' || act === 'again') restartRun();
        else if (act === 'menu') returnToMenu();
        else if (act === 'settings') settingsOverlay.classList.add('on');
    }

    pauseOverlay.addEventListener('click', handleOverlayAction);
    gameOverOverlay.addEventListener('click', handleOverlayAction);

    // ==========================================
    // משימות יומיות + "המטרה הבאה" במסך הסיום
    // ==========================================
    // שלוש משימות ביום (מתאפסות בחצות לפי שעון המכשיר). ההתקדמות נשמרת ב-localStorage.
    // לכל משימה פרס במטבעות שנאסף בלחיצה על Claim בתפריט.
    const MISSIONS_KEY = 'bb3d_missions';
    const MISSION_TYPES = {
        rocks: { icon: '🪨', text: n => `Destroy ${n} rocks`,         targets: [40, 70, 110] },
        coins: { icon: '🪙', text: n => `Collect ${n} coins`,         targets: [50, 100, 160] },
        level: { icon: '🌊', text: n => `Reach level ${n} in one run`, targets: [4, 6, 8] },
        runs:  { icon: '🎮', text: n => `Finish ${n} runs`,           targets: [2, 4, 6] }
    };
    const MISSION_REWARDS = [150, 300, 500];   // קל / בינוני / קשה (מטבעות)

    function missionDayKey() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
    // מחולל אקראי עם זרע (אותן משימות לכל מי שפותח באותו יום)
    function missionRand(seedStr) {
        let h = 2166136261;
        for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
        return () => {
            h += 0x6D2B79F5;
            let t = h;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function generateMissions(dayKey) {
        const rnd = missionRand('bb3d-' + dayKey);
        const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
        const types = shuffle(Object.keys(MISSION_TYPES));
        const tiers = shuffle([0, 1, 2]);
        return types.slice(0, 3).map((type, i) => ({
            type, tier: tiers[i],
            target: MISSION_TYPES[type].targets[tiers[i]],
            reward: MISSION_REWARDS[tiers[i]],
            progress: 0, claimed: false
        }));
    }

    let missionsState = null;
    function saveMissions() {
        try { localStorage.setItem(MISSIONS_KEY, JSON.stringify(missionsState)); } catch (e) { /* ignore */ }
    }
    function loadMissions() {
        const key = missionDayKey();
        try {
            const saved = JSON.parse(localStorage.getItem(MISSIONS_KEY));
            if (saved && saved.date === key && Array.isArray(saved.list) && saved.list.length === 3) { missionsState = saved; return; }
        } catch (e) { /* ignore */ }
        missionsState = { date: key, list: generateMissions(key) };
        saveMissions();
    }
    function missionText(m) { return MISSION_TYPES[m.type].text(m.target); }
    function missionDone(m) { return m.progress >= m.target; }
    function missionReadyCount() { return missionsState.list.filter(m => missionDone(m) && !m.claimed).length; }

    // ---- אירועים מהמשחק ----
    const runStats = { rocks: 0, coins: 0, level: 1, active: false };
    function freshMissions() {
        if (!missionsState || missionsState.date !== missionDayKey()) { loadMissions(); renderMissions(); }
    }
    function missionAdd(type, amount) {
        freshMissions();
        missionsState.list.forEach(m => {
            if (m.type !== type || missionDone(m)) return;
            m.progress = Math.min(m.target, m.progress + amount);
            if (missionDone(m)) showMissionToast(m);
        });
    }
    function missionMax(type, value) {
        freshMissions();
        missionsState.list.forEach(m => {
            if (m.type !== type || missionDone(m)) return;
            m.progress = Math.min(m.target, Math.max(m.progress, value));
            if (missionDone(m)) showMissionToast(m);
        });
    }
    function missionOnRock() { runStats.rocks++; missionAdd('rocks', 1); }
    function missionOnCoin(n) { runStats.coins += n; missionAdd('coins', n); }
    function missionOnLevel(lv) { runStats.level = Math.max(runStats.level, lv); missionMax('level', lv); }
    function missionOnRunStart() { runStats.rocks = 0; runStats.coins = 0; runStats.level = 1; runStats.active = true; }
    function missionOnRunEnd(finished) {
        if (!runStats.active && !finished) { renderMissions(); return; }
        runStats.active = false;
        if (finished) missionAdd('runs', 1);
        saveMissions();
        renderMissions();
    }

    // ---- סגנונות ----
    const missionStyle = document.createElement('style');
    missionStyle.textContent = `
        .msn-section{margin-bottom:6px}
        .msn-sub{font-size:11px;font-weight:700;color:rgba(255,255,255,.55);margin:-2px 2px 8px;letter-spacing:.04em}
        .msn-list{display:flex;flex-direction:column;gap:8px}
        .msn-row{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:14px;
            background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.03));border:1px solid rgba(255,214,140,.16)}
        .msn-row.ready{border-color:rgba(255,210,74,.75);box-shadow:0 0 0 1px rgba(255,210,74,.25),0 0 18px rgba(255,190,40,.25)}
        .msn-row.claimed{opacity:.55}
        .msn-ico{flex:none;width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:21px;
            background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.08)}
        .msn-main{flex:1;min-width:0}
        .msn-text{font-size:13px;font-weight:800;color:#f6efe2;line-height:1.15;margin-bottom:5px}
        .msn-bar{height:7px;border-radius:999px;background:rgba(0,0,0,.4);overflow:hidden}
        .msn-bar i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#f0a028,#ffe27a);transition:width .3s}
        .msn-num{font-size:10px;font-weight:700;color:rgba(255,255,255,.55);margin-top:3px;font-variant-numeric:tabular-nums}
        .msn-act{flex:none;min-width:74px;text-align:center}
        .msn-state{display:inline-block;font-size:12px;font-weight:800;color:#ffd24a;padding:6px 8px;border-radius:999px;background:rgba(255,210,74,.10);border:1px solid rgba(255,210,74,.28)}
        .msn-state.done{color:#7be495;background:rgba(80,200,120,.10);border-color:rgba(80,200,120,.30)}
        .msn-claim{font:inherit;font-weight:900;font-size:13px;color:#3a1d05;padding:9px 10px;border:0;border-radius:12px;white-space:nowrap;
            background:linear-gradient(#ffe27a,#f0a028);box-shadow:0 3px 0 #b36d10;animation:msnPulse 1.1s ease-in-out infinite;touch-action:manipulation}
        .msn-claim:active{transform:translateY(2px);box-shadow:0 1px 0 #b36d10}
        @keyframes msnPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
        .msn-toast{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 118px);transform:translate(-50%,-14px);z-index:68;pointer-events:none;
            opacity:0;transition:opacity .25s,transform .25s;max-width:88vw;padding:9px 14px;border-radius:14px;text-align:center;
            font-family:Rubik,system-ui,Arial,sans-serif;direction:ltr;font-size:13px;font-weight:800;color:#3a1d05;
            background:linear-gradient(#ffe27a,#f0a028);box-shadow:0 8px 22px rgba(0,0,0,.45)}
        .msn-toast.on{opacity:1;transform:translate(-50%,0)}
        .pz-box{max-height:92vh;overflow-y:auto;-webkit-overflow-scrolling:touch}   /* מסך הסיום ארוך יותר עכשיו: שלא ייחתך בטלפונים נמוכים */
        .go-stats{display:flex;gap:8px;margin:10px 0 8px}
        .go-stats>div{flex:1;padding:8px 4px;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.08)}
        .go-stats span{display:block;font-size:11px;font-weight:700;color:rgba(255,255,255,.55);letter-spacing:.06em;text-transform:uppercase}
        .go-stats b{display:block;font-size:19px;color:#ffd24a;font-variant-numeric:tabular-nums}
        .go-card{margin:8px 0 0;padding:10px 12px;border-radius:14px;text-align:left;background:rgba(0,0,0,.28);border:1px solid rgba(255,214,140,.18)}
        .go-card:empty{display:none}
        .go-card.ready{border-color:rgba(255,210,74,.7);box-shadow:0 0 16px rgba(255,190,40,.22)}
        .go-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:6px}
        .go-top span{font-size:10px;font-weight:900;letter-spacing:.12em;color:rgba(255,255,255,.55)}
        .go-top b{font-size:14px;color:#fff;text-align:right}
        .go-sub{font-size:12px;font-weight:700;color:rgba(255,255,255,.75);margin-top:6px}
        .go-sub.ok{color:#7be495}
    `;
    document.head.appendChild(missionStyle);

    // ---- הודעה קצרה כשמשימה הושלמה באמצע ריצה ----
    const msnToast = document.createElement('div');
    msnToast.className = 'msn-toast';
    document.body.appendChild(msnToast);
    let msnToastTimer = null;
    function showMissionToast(m) {
        msnToast.textContent = `✓ Mission complete: ${missionText(m)} (+${m.reward} C, claim in menu)`;
        msnToast.classList.add('on');
        clearTimeout(msnToastTimer);
        msnToastTimer = setTimeout(() => msnToast.classList.remove('on'), 2800);
    }

    // ---- כרטיס המשימות בתפריט הפתיחה (נבנה ב-JS, בראש אזור הגלילה) ----
    let msnSection = null;
    function buildMissionsSection() {
        const scroll = splashScreen && splashScreen.querySelector('.splash-scroll');
        if (!scroll) return;
        msnSection = document.createElement('section');
        msnSection.className = 'splash-section msn-section';
        msnSection.innerHTML = `
            <div class="shop-section-title">Daily Missions</div>
            <div class="msn-sub" data-msn="timer"></div>
            <div class="msn-list" data-msn="list"></div>`;
        scroll.insertBefore(msnSection, scroll.firstChild);
        msnSection.addEventListener('click', (e) => {
            const b = e.target.closest('[data-claim]');
            if (b) claimMission(parseInt(b.dataset.claim, 10));
        });
    }
    function renderMissions() {
        if (!msnSection || !missionsState) return;
        if (missionsState.date !== missionDayKey()) loadMissions();
        const now = new Date();
        const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const mins = Math.max(1, Math.round((midnight - now) / 60000));
        msnSection.querySelector('[data-msn="timer"]').textContent = `New missions in ${Math.floor(mins / 60)}h ${mins % 60}m`;
        msnSection.querySelector('[data-msn="list"]').innerHTML = missionsState.list.map((m, i) => {
            const done = missionDone(m);
            const pct = Math.round(Math.min(1, m.progress / m.target) * 100);
            let action;
            if (m.claimed) action = '<span class="msn-state done">Done ✓</span>';
            else if (done) action = `<button class="msn-claim" type="button" data-claim="${i}">Claim +${m.reward}</button>`;
            else action = `<span class="msn-state">+${m.reward} C</span>`;
            return `<div class="msn-row${done && !m.claimed ? ' ready' : ''}${m.claimed ? ' claimed' : ''}">
                <div class="msn-ico">${MISSION_TYPES[m.type].icon}</div>
                <div class="msn-main">
                    <div class="msn-text">${missionText(m)}</div>
                    <div class="msn-bar"><i style="width:${pct}%"></i></div>
                    <div class="msn-num">${Math.min(m.progress, m.target).toLocaleString('en-US')} / ${m.target.toLocaleString('en-US')}</div>
                </div>
                <div class="msn-act">${action}</div>
            </div>`;
        }).join('');
    }
    function claimMission(i) {
        const m = missionsState.list[i];
        if (!m || m.claimed || !missionDone(m)) return;
        m.claimed = true;
        coins += m.reward;
        localStorage.setItem('bb3d_coins', coins);
        saveMissions();
        playSound('coin');
        renderMissions();
        updateUI();
    }

    // ---- מסך הסיום: סטטיסטיקות, מטרה הבאה, ומשימה קרובה ----
    function pickNextGoal() {
        const goals = [
            { label: `Fire Power → Lvl ${firePowerLvl + 1}`, cost: firePowerLvl * 50 },
            { label: `Fire Rate → Lvl ${fireRateLvl + 1}`, cost: fireRateLvl * 60 }
        ];
        if (ownedWeapons.includes(activeWeapon)) {
            const sc = nextStarCost(activeWeapon);
            if (sc !== null) goals.push({ label: `${WEAPONS[activeWeapon].name} → ★${getStars(activeWeapon) + 1}`, cost: sc });
        }
        if (!armoredCannonOwned) goals.push({ label: 'Armored Cannon', cost: ARMORED_CANNON_PRICE });
        if (!hoverCannonOwned) goals.push({ label: 'Hover Cannon', cost: HOVER_CANNON_PRICE });
        const unaffordable = goals.filter(g => g.cost > coins).sort((a, b) => (a.cost - coins) - (b.cost - coins));
        if (unaffordable.length) return unaffordable[0];            // הכי קרוב להשגה
        return goals.sort((a, b) => b.cost - a.cost)[0];            // הכול בהישג יד: מציעים את היקר ביותר
    }
    function fillGameOverExtras(isNewBest) {
        const q = k => gameOverOverlay.querySelector(`[data-go="${k}"]`);
        q('rocks').textContent = runStats.rocks;
        q('coins').textContent = `+${runStats.coins}`;
        q('level').textContent = runStats.level;

        const gapEl = q('gap');
        if (!isNewBest && bestScore > score && score >= bestScore * 0.5) {
            gapEl.textContent = `Only ${(bestScore - score + 1).toLocaleString('en-US')} to beat your best!`;
            gapEl.style.display = 'block';
        } else gapEl.style.display = 'none';

        const goal = pickNextGoal();
        const can = coins >= goal.cost;
        const pct = Math.round(Math.min(1, coins / goal.cost) * 100);
        const goalEl = q('goal');
        goalEl.classList.toggle('ready', can);
        goalEl.innerHTML = `
            <div class="go-top"><span>NEXT GOAL</span><b>${goal.label}</b></div>
            <div class="msn-bar"><i style="width:${pct}%"></i></div>
            <div class="go-sub${can ? ' ok' : ''}">${can
                ? `Ready to buy! (${goal.cost.toLocaleString('en-US')} C) Open the menu to upgrade`
                : `${coins.toLocaleString('en-US')} / ${goal.cost.toLocaleString('en-US')} C · ${(goal.cost - coins).toLocaleString('en-US')} to go`}</div>`;

        const ready = missionsState.list.find(m => missionDone(m) && !m.claimed);
        const open = missionsState.list.filter(m => !missionDone(m)).sort((a, b) => (b.progress / b.target) - (a.progress / a.target))[0];
        const missionEl = q('mission');
        missionEl.classList.toggle('ready', !!ready);
        if (ready) {
            missionEl.innerHTML = `
                <div class="go-top"><span>MISSION</span><b>🎁 ${missionText(ready)}</b></div>
                <div class="go-sub ok">Complete! Claim +${ready.reward} C in the menu</div>`;
        } else if (open) {
            const mp = Math.round(Math.min(1, open.progress / open.target) * 100);
            missionEl.innerHTML = `
                <div class="go-top"><span>MISSION</span><b>${missionText(open)}</b></div>
                <div class="msn-bar"><i style="width:${mp}%"></i></div>
                <div class="go-sub">${open.progress.toLocaleString('en-US')} / ${open.target.toLocaleString('en-US')} · +${open.reward} C</div>`;
        } else {
            missionEl.innerHTML = `<div class="go-top"><span>MISSION</span><b>All done today ✓</b></div><div class="go-sub">New missions tomorrow</div>`;
        }
        const menuBtn = gameOverOverlay.querySelector('[data-act="menu"]');
        if (menuBtn) menuBtn.textContent = (ready || can) ? 'Menu 🎁' : 'Menu';
    }

    // ---- אתחול ושמירה ----
    loadMissions();
    buildMissionsSection();
    renderMissions();
    setInterval(() => {
        if (splashScreen && !splashScreen.classList.contains('hidden')) renderMissions();
    }, 30000);
    window.addEventListener('pagehide', saveMissions);
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveMissions(); });

    // ==========================================
    // שמיים חיים: מטוסים מאחורי הפירמידות (שלב 2)
    // ==========================================
    // אפשר לשנות כאן. מהירות ביחידות לשנייה (לא תלוי במהירות המסך).
    const SKY_PLANE_SPEED = 1.0;      // מכפיל מהירות מטוסים
    // תדירות המטוסים: אחרי שמטוס יוצא מהמסך הוא נעלם ומופיע שוב רק אחרי הפסקה אקראית בין שני הערכים (בשניות).
    // להגדיל = מטוסים נדירים יותר, להקטין = תכופים יותר.
    const SKY_PLANE_GAP_MIN = 35;
    const SKY_PLANE_GAP_MAX = 70;
    const SKY_PLANE_FIRST_MIN = 10;   // הופעה ראשונה אחרי תחילת המשחק (שניות)
    const SKY_PLANE_FIRST_MAX = 25;

    const skyGroup = new THREE.Group();
    scene.add(skyGroup);   // לא ב-mapGroup, כדי ש-buildMap לא ימחק אותם

    // פס עשן למטוס: טקסטורה מדרגת שקיפות.
    function makeContrailTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 8;
        const g = c.getContext('2d');
        const grad = g.createLinearGradient(0, 0, 256, 0);
        grad.addColorStop(0, 'rgba(255,240,220,0.0)');
        grad.addColorStop(0.35, 'rgba(255,236,210,0.28)');
        grad.addColorStop(1, 'rgba(255,230,200,0.55)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 256, 8);
        return new THREE.CanvasTexture(c);
    }
    const contrailTex = makeContrailTexture();
    const planeMat = new THREE.MeshBasicMaterial({ color: 0x35252d, fog: false });
    const planeLightMat = new THREE.MeshBasicMaterial({ color: 0xff3a30, fog: false });

    const skyPlanes = [];
    [
        { y: 26, z: -74, s: 3.2, v: 9, x: -70, jet: true },
        { y: 20, z: -68, s: 2.4, v: -6, x: 75, jet: false }
    ].forEach(p => {
        const g = new THREE.Group();
        const dir = Math.sign(p.v);
        const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 3.2, 8), planeMat);
        fus.rotation.z = Math.PI / 2;
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 8), planeMat);
        nose.rotation.z = -Math.PI / 2;
        nose.position.x = 1.85;
        const wing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 3.2), planeMat);
        wing.position.set(0.2, -0.02, 0);
        const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 2.4), planeMat);
        tailWing.position.set(-1.35, 0.0, 0);
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.06), planeMat);
        fin.position.set(-1.45, 0.5, 0);
        g.add(fus, nose, wing, tailWing, fin);
        if (p.jet) {
            [-0.7, 0.7].forEach(z => {
                const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 8), planeMat);
                eng.rotation.z = Math.PI / 2;
                eng.position.set(0.3, -0.18, z);
                g.add(eng);
            });
        }
        const light = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), planeLightMat);
        light.position.set(-1.55, 0.95, 0);
        g.add(light);

        const trail = new THREE.Mesh(
            new THREE.PlaneGeometry(10, 0.3),
            new THREE.MeshBasicMaterial({ map: contrailTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })
        );
        trail.position.set(-6.7, 0, 0);
        g.add(trail);

        g.scale.set(p.s * dir, p.s, p.s);   // dir=-1 הופך כיוון טיסה
        const startX = dir > 0 ? -80 : 80;
        g.position.set(startX, p.y, p.z);
        g.visible = false;                  // המטוס מחכה מחוץ למסך עד שהטיימר מסתיים
        g.userData = {
            v: p.v, y: p.y, light, startX,
            wait: SKY_PLANE_FIRST_MIN + Math.random() * (SKY_PLANE_FIRST_MAX - SKY_PLANE_FIRST_MIN)
        };
        skyGroup.add(g);
        skyPlanes.push(g);
    });

    let skyLastTime = null;
    function updateSkyTraffic(time) {
        skyGroup.visible = !mapUsesWallpaper;   // מטוסים לא עוברים מול פירמידות מצוירות
        if (mapUsesWallpaper) return;
        if (skyLastTime === null) skyLastTime = time;
        const dt = Math.min(0.1, Math.max(0, (time - skyLastTime) / 1000));
        skyLastTime = time;
        const t = time * 0.001;

        skyPlanes.forEach(p => {
            const u = p.userData;

            // ממתין מחוץ למסך עד שהטיימר מסתיים, ואז יוצא למעבר חדש.
            if (u.wait > 0) {
                u.wait -= dt;
                if (u.wait > 0) return;
                p.position.x = u.startX;
                p.visible = true;
            }

            p.position.x += u.v * SKY_PLANE_SPEED * dt;
            p.position.y = u.y + Math.sin(t * 0.3 + u.v) * 0.4;
            u.light.visible = (Math.floor(t * 1.6) % 2) === 0;

            // סיים את המעבר: נעלם ומחכה הפסקה אקראית לפני המעבר הבא.
            if ((u.v > 0 && p.position.x > 80) || (u.v < 0 && p.position.x < -80)) {
                p.visible = false;
                u.wait = SKY_PLANE_GAP_MIN + Math.random() * (SKY_PLANE_GAP_MAX - SKY_PLANE_GAP_MIN);
            }
        });
    }

    // ==========================================
    // 11. לולאת המשחק
    // ==========================================
    let idleShadowsDone = false;

    let resChecked = (window.devicePixelRatio || 1) <= 1.5, resLast = 0, resAcc = 0, resFrames = 0, resWarm = 0;

    // ================= פאנל בדיקה לאיתור ההבהוב: מופיע רק כשפותחים את המשחק עם ?debug=1 בסוף הכתובת =================
    if (/[?&]debug=1/.test(location.search)) (function debugPanel() {
        const tests = [];
        const cannonMats = () => { const set = new Set(); cannonGroup.traverse(o => { if (o.isMesh && o.material && !Array.isArray(o.material) && o.material.isMeshStandardMaterial) set.add(o.material); }); return [...set]; };
        const cannonMeshes = () => { const a = []; cannonGroup.traverse(o => { if (o.isMesh) a.push(o); }); return a; };
        const remember = m => { if (!m.userData.dbg) m.userData.dbg = { obc: m.onBeforeCompile, env: m.envMap, envI: m.envMapIntensity, rough: m.roughness, metal: m.metalness }; return m.userData.dbg; };
        function add(id, label, apply) { tests.push({ id, label, on: true, apply }); }
        // 1. תוספות הקוד המיוחדות על חומרי התותח (קווי פאנלים, שריטות, אור קצה)
        add('shader', 'קוד מיוחד בחומרים', on => cannonMats().forEach(m => { const d = remember(m);
            m.onBeforeCompile = on ? d.obc : function () {}; m.customProgramCacheKey = on ? THREE.Material.prototype.customProgramCacheKey : () => 'dbg-plain'; m.needsUpdate = true; }));
        // 2. החזרים מבריקים (מפת הסביבה + ברק)
        add('shiny', 'החזרים מבריקים', on => cannonMats().forEach(m => { const d = remember(m);
            m.envMap = on ? d.env : null; m.roughness = on ? d.rough : Math.max(d.rough, 0.75); m.metalness = on ? d.metal : Math.min(d.metal, 0.3); m.needsUpdate = true; }));
        // 3. צל שהתותח מקבל על עצמו
        add('selfshadow', 'צל על התותח עצמו', on => cannonMeshes().forEach(o => { if (o.userData.dbgRecv === undefined) o.userData.dbgRecv = o.receiveShadow;
            o.receiveShadow = on ? o.userData.dbgRecv : false; if (o.material) o.material.needsUpdate = true; }));
        // 4. כל הצללים בסצנה (מפת הצללים של השמש)
        add('shadows', 'כל הצללים (שמש)', on => { sunLight.castShadow = on; scene.traverse(o => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; }); });
        // 5. הכתם הכהה שמתחת לתותח
        add('blob', 'כתם צל מתחת לתותח', on => { cannonShadow.visible = on; cannonShadowSoft.visible = on; });
        // 6. שכבת צבע קולנועית שמעל כל המסך (mix-blend)
        add('grade', 'שכבת צבע מעל המסך', on => { cinematicGrade.style.display = on ? '' : 'none'; });
        // 8. אנימציות של כפתור ה-Level Up (מופיע רק לפני תחילת המשחק)
        add('lvanim', 'אנימציות כפתור Level Up', on => { document.body.classList.toggle('dbg-no-lvanim', !on); });
        // 9. כל השכבות שמעל המשחק (פס עליון, כפתורים, כיתובים)
        add('overlays', 'כל הכיתובים והכפתורים', on => { document.body.classList.toggle('dbg-no-overlay', !on); });
        // 10. ציור התמונה בזמן ההמתנה (כבוי = התמונה האחרונה נשארת על המסך ולא מצוירת מחדש)
        add('render', 'ציור חוזר בזמן המתנה', on => { window.__dbgNoRender = !on; });
        // חלקים של מודל ה-GLB (להסתיר אחד-אחד ולראות איזה מהם מהבהב)
        const glbPart = test => { const a = []; cannonGroup.traverse(o => { if (o.isMesh && test(o)) a.push(o); }); return a; };
        const hideParts = (test, on) => glbPart(test).forEach(o => { o.visible = on; });
        add('g_detail', 'GLB: קווים ופרטים על הגוף', on => hideParts(o => o.userData.glbMat === 'CL_Groove' || o.userData.glbMat === 'CL_SteelLite', on));
        add('g_ring', 'GLB: טבעת הכיפה', on => hideParts(o => o.userData.glbMat === 'CL_Ring', on));
        add('g_dome', 'GLB: הכיפה', on => hideParts(o => o.userData.glbMat === 'CL_Glass', on));
        add('g_body', 'GLB: גוף התותח', on => hideParts(o => o.userData.glbMat === 'CL_Steel' || o.userData.glbMat === 'CL_Chassis', on));
        add('g_barrels', 'GLB: קנים', on => hideParts(o => /^CL_(Barrel|BarrelDk|Hole)$/.test(o.userData.glbMat), on));
        add('g_wheels', 'GLB: גלגלים', on => hideParts(o => /^CL_(Rubber|RimStar|RimDark|RimLip)$/.test(o.userData.glbMat), on));
        add('g_susp', 'GLB: מתלים וקפיצים', on => hideParts(o => /^CL_(ArmSteel|FrameDark|Coil)$/.test(o.userData.glbMat) || (o.parent && /^CL_Sus/.test(o.parent.name || '')), on));
        // 7. רזולוציה גבוהה
        add('res', 'רזולוציה גבוהה', on => { renderer.setPixelRatio(on ? QUALITY.pixelRatio : 1); updateCameraForDevice(); });

        const st = document.createElement('style');
        st.textContent = `.dbg{position:fixed;left:8px;top:calc(env(safe-area-inset-top,0px) + 96px);z-index:200;width:178px;padding:8px;border-radius:12px;
            background:rgba(10,8,6,.86);border:1px solid rgba(255,255,255,.25);font:600 12px Rubik,system-ui,sans-serif;color:#fff;direction:rtl;max-height:62vh;overflow-y:auto;-webkit-overflow-scrolling:touch}
            .dbg,.dbg *{touch-action:pan-y!important}
            .dbg h4{margin:0 0 6px;font-size:12px;color:#ffd23f;display:flex;justify-content:space-between;align-items:center}
            .dbg button{all:unset;box-sizing:border-box;display:flex;justify-content:space-between;align-items:center;width:100%;padding:6px 8px;margin-top:4px;border-radius:8px;
            background:rgba(255,255,255,.08);cursor:pointer}
            .dbg button b{font-size:11px;padding:2px 7px;border-radius:999px;background:#2fc48a;color:#04210f}
            .dbg button.off b{background:#e04a3a;color:#fff}
            .dbg .min{all:unset;font-size:16px;padding:0 6px;cursor:pointer}
            .dbg.small button.t{display:none}
.dbg-no-lvanim .lv-wrap,.dbg-no-lvanim .lv-wrap *,.dbg-no-lvanim .lv-wrap::after,.dbg-no-lvanim .lv-hint{animation:none!important}
            .dbg-no-lvanim .lv-shine{display:none!important}
            .dbg-no-overlay #ui-container,.dbg-no-overlay .lv-wrap,.dbg-no-overlay .lv-hint,.dbg-no-overlay .pz-btn{visibility:hidden!important}
                        .dbg .note{margin-top:6px;font-size:10px;font-weight:500;color:rgba(255,255,255,.6);line-height:1.3}`;
        document.head.appendChild(st);
        const box = document.createElement('div');
        box.className = 'dbg';
        box.innerHTML = '<h4><span>בדיקת הבהוב</span><button class="min" type="button">–</button></h4>' +
            tests.map(t => `<button class="t" type="button" data-id="${t.id}"><span>${t.label}</span><b>פועל</b></button>`).join('') +
            '<button class="t" type="button" data-id="all"><span>הכל חזרה לפועל</span><b>↺</b></button>' +
            `<button class="t" type="button" data-id="aa"><span>החלקת קצוות (טוען מחדש)</span><b>${/[?&]aa=0/.test(location.search) ? 'כבוי' : 'פועל'}</b></button>` +
            '<div class="note t">לחץ על כפתור אחד בכל פעם ובדוק אם ההבהוב נעלם</div>';
        document.body.appendChild(box);
        ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(ev => box.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
        box.querySelector('.min').addEventListener('click', () => { box.classList.toggle('small'); box.querySelector('.min').textContent = box.classList.contains('small') ? '+' : '–'; });
        const show = t => { const b = box.querySelector(`[data-id="${t.id}"]`); b.classList.toggle('off', !t.on); b.querySelector('b').textContent = t.on ? 'פועל' : 'כבוי'; };
        box.querySelectorAll('button.t').forEach(b => b.addEventListener('click', () => {
            if (b.dataset.id === 'aa') { location.href = location.pathname + (/[?&]aa=0/.test(location.search) ? '?debug=1' : '?debug=1&aa=0'); return; }
            if (b.dataset.id === 'all') { tests.forEach(t => { if (!t.on) { t.on = true; t.apply(true); show(t); } }); }
            else { const t = tests.find(x => x.id === b.dataset.id); t.on = !t.on; t.apply(t.on); show(t); }
            if (typeof idleShadowsDone !== 'undefined') idleShadowsDone = false;
            renderer.shadowMap.needsUpdate = true;
        }));
        window.__dbgTests = tests;
    })();

    function animate(time) {
        requestAnimationFrame(animate);
        if (!isPaused) updateSkyTraffic(time);

        if (!isGameStarted || isPaused || isGameOver || awaitingStart) {
            // מסכי המתנה (תפריט / השהיה / סיום / לפני לחיצה): מציירים כל פריים (דילוג על פריימים גורם
            // בחלק מהטלפונים להבהוב - המסך מציג לסירוגין פריים ישן). כדי שזה יישאר זול: מפת הצללים מחושבת
            // פעם אחת בכניסה למצב ההמתנה ומוקפאת (שום דבר לא זז), וכך כל פריים כמעט חצי מעלות פריים רגיל.
            if (!idleShadowsDone) { idleShadowsDone = true; idleRedraw(30); }          // נכנסנו עכשיו למצב המתנה
            if (idleRedrawLeft > 0 && !window.__dbgNoRender) {
                idleRedrawLeft--;
                renderer.shadowMap.needsUpdate = true;
                if (CLASSIC_TOON) updatePaintUniforms();
                updateContactShadows();
                renderer.render(scene, camera);
            }
            resLast = 0;
            return;
        }
        if (idleShadowsDone) { idleShadowsDone = false; renderer.shadowMap.autoUpdate = true; }
        renderer.shadowMap.autoUpdate = true;

        // בדיקת רזולוציה: 5 שניות משחק ראשונות. מתחת ל-45 פריימים בשנייה ברזולוציה גבוהה -> יורדים ל-1.5 לתמיד.
        if (!resChecked) {
            if (resLast && ++resWarm > 60) {
                const d = time - resLast;
                if (d < 250) { resAcc += d; resFrames++; }
                if (resAcc > 5000) {
                    resChecked = true;
                    if (resFrames * 1000 / resAcc < 45 && QUALITY.pixelRatio > 1.5) {
                        QUALITY.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
                        try { localStorage.setItem('bb3d_low_res', '1'); } catch (e) { /* ignore */ }
                        updateCameraForDevice();
                    }
                }
            }
            resLast = time;
        }

        // ======================================
        // תנועת התותח + רתיעה קטנה בירי
        // ======================================
        cannonGroup.position.x += (targetX - cannonGroup.position.x) * 0.2;
        cannonShadow.position.x += (cannonGroup.position.x - cannonShadow.position.x) * 0.3;
        cannonShadowSoft.position.x += (cannonGroup.position.x - cannonShadowSoft.position.x) * 0.32;
        {
            const shK = CANNON_SCALE / CANNON_BASE_SCALE;
            const hvK = activeCannon === 'hover' ? 0.86 : 1;
            cannonShadow.scale.set(1.18 * shK * hvK, 0.76 * shK * hvK, 1);
            cannonShadowSoft.scale.set(1.10 * shK * hvK, 0.58 * shK * hvK, 1);
            cannonShadow.visible = cannonShadowSoft.visible = false;   // בלי כתמי צל עגולים: הצל האמיתי של השמש מספיק
        }
        cannonRecoil *= 0.78;

        // רתיעה מכנית של מכלול הקנים - בנוסף לתנועת הגוף.
        const isArmored = activeCannon === 'armored';
        barrelAssembly.position.z +=
            ((isArmored ? 0 : -cannonRecoil * 0.65) - barrelAssembly.position.z) * 0.35;
        if (armored.ready) armored.barrels.position.y = armored.barrelsY - (isArmored ? cannonRecoil * 0.30 : 0);   // הקנים המשוריינים נרתעים כלפי מטה לתוך התושבת

        // הגלגלים נשארים על הקרקע; הגוף הוא זה שצולל ומתרומם על המתלים.
        cannonGroup.position.y = getCannonBaseY();
        if (activeCannon === 'hover') updateHoverCannon(time, targetX - cannonGroup.position.x);
        else updateSuspensionMotion();

        // ======================================
        // גלגול הגלגלים - תנועה אופקית אמיתית
        // ======================================
        // התותח נע על ציר X, ולכן הגלגלים צריכים להסתובב סביב ציר Z.
        // אין כאן היגוי נוסף: כל הגלגלים נשארים ישרים ומתגלגלים באותה מהירות.
        const currentCannonX = cannonGroup.position.x;
        const previousCannonX = cannonGroup.userData.previousWheelX ?? currentCannonX;
        const wheelTravel = currentCannonX - previousCannonX;
        const wheelRadius = 0.60 * CANNON_SCALE;
        const spinAmount = wheelRadius > 0.001 ? wheelTravel / wheelRadius : 0;

        if (activeCannon !== 'hover') cannonWheels.forEach(wheelOuter => {
            if (wheelOuter.userData.spinGroup && Math.abs(spinAmount) > 0.000001) {
                wheelOuter.userData.spinGroup.rotation.z -= spinAmount;
            }
        });

        cannonGroup.userData.previousWheelX = currentCannonX;
        updateDriveDust(wheelTravel);

        // ======================================
        // ירי
        // ======================================
        {
            // מיקום הקנים של התותח הפעיל
            let muzzleXs, muzzleY;
            if (activeCannon === 'armored' && armored.ready) {
                muzzleY = cannonGroup.position.y + ARMORED_MUZZLE_Y * CANNON_SCALE;
                muzzleXs = [cannonGroup.position.x - 0.35 * CANNON_SCALE, cannonGroup.position.x + 0.35 * CANNON_SCALE];
            } else if (activeCannon === 'hover') {
                muzzleY = cannonGroup.position.y + (hoverRig.position.y + HV_MUZZLE_Y * HV_SIZE) * CANNON_SCALE;
                muzzleXs = [cannonGroup.position.x - HV_BARREL_X * HV_SIZE * CANNON_SCALE, cannonGroup.position.x + HV_BARREL_X * HV_SIZE * CANNON_SCALE];
            } else {
                muzzleY = cannonGroup.position.y + (classicGlbActive ? 2.68 : 1.5 + CANNON_BODY_LIFT) * CANNON_SCALE;   // 2.68 = פתח הקנים במודל
                muzzleXs = [cannonGroup.position.x - 0.35 * CANNON_SCALE, cannonGroup.position.x + 0.35 * CANNON_SCALE];
            }

            streamMuzzleXs = muzzleXs;
            streamMuzzleY = muzzleY;

            {
                hideLaser();
                const shotInterval = activeWeapon === 'rocket' ? 1000 / (fireRate * ROCKET_RATE) : 1000 / (fireRate * 4);
                if (time - lastShotTime > shotInterval) {
                    if (activeWeapon === 'lightning') {
                        const spacing = Math.max(0.2, shotInterval / 16.667 * 0.42);   // מרחק בין קליעים עוקבים
                        lightningOrbEvery = Math.max(1, Math.round(PLASMA_ORB_GAP / spacing));
                    }
                    muzzleXs.forEach((bx, bi) => {
                        if (activeWeapon === 'rocket') spawnRocket(bx, muzzleY, 0);
                        else if (activeWeapon === 'laser') {
                            if (laserDoubleBolts()) { spawnLaserBolt(bx - 0.17, muzzleY); spawnLaserBolt(bx + 0.17, muzzleY); }
                            else spawnLaserBolt(bx, muzzleY);
                        }
                        else spawnBullet(bx, muzzleY, 0, activeWeapon === 'lightning' ? 'lightning' : null, bi);
                        spawnMuzzleFlash(bx, muzzleY, 0, activeWeapon === 'lightning' ? 0x9fe6ff : undefined);
                    });
                    if (activeWeapon === 'standard') {
                        const fan = standardFanAngles();
                        if (fan.length) {
                            fanToggle = !fanToggle;   // בכל ירייה שנייה, כדי לא להכביד
                            if (fanToggle) {
                                fan.forEach(ang => {
                                    const fb = spawnBullet(cannonGroup.position.x, muzzleY, 0, null, 0);
                                    fb.userData.vx = 0.42 * Math.tan(ang);
                                    fb.rotation.z = -ang;
                                });
                            }
                        }
                    }
                    cannonRecoil = 0.14;
                    suspensionKick(0.016, 0.010);
                    lastShotTime = time;
                }
            }
        }

        // ======================================
        // כדורים
        // ======================================
        for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i];
            b.position.y += (b.userData && b.userData.speed) || 0.42;
            if (b.userData && b.userData.vx) b.position.x += b.userData.vx;
            if (b.userData && b.userData.flame) b.userData.flame.scale.set(1, 0.75 + Math.random() * 0.55, 1);

            if (b.position.y > 18 || Math.abs(b.position.x) > 16) {
                scene.remove(b);
                bullets.splice(i, 1);
            }
        }

        updatePlasmaOrbs(time);
        updateLaserBolts(time);

        // ======================================
        // סלעים
        // ======================================
        // מהירות התותח בפריים הזה (לחישוב קפיצה נכונה כשהוא נע לתוך סלע).
        const cannonColVx = cannonGroup.position.x - (cannonGroup.userData.prevColX ?? cannonGroup.position.x);
        cannonGroup.userData.prevColX = cannonGroup.position.x;

        for (let rIdx = rocks.length - 1; rIdx >= 0; rIdx--) {
            const r = rocks[rIdx];
            const data = r.userData;

            if (data.hitCooldown > 0) data.hitCooldown -= 1;
            if (data.isBoss) updateBossMotion(r, data);

            // הבהוב פגיעה: הסלע מתחמם לרגע ו"קופץ" מעט בגודל, ואז חוזר לרגיל.
            if (data.flash > 0) {
                data.flash = Math.max(0, data.flash - 0.12);
                r.material.emissive.copy(data.baseEmissive).lerp(ROCK_FLASH_COLOR, data.flash);
                r.material.emissiveIntensity = (r.material.emissiveMap ? 2.4 : 0.5) + data.flash * 0.8;
                r.scale.setScalar(1 + data.flash * 0.05);
            }

            if (!data.entering && !data.isBoss) data.vy -= data.g;     // בכניסה מהצד אין כבידה. הבוס מרחף
            r.position.x += data.vx;
            r.position.y += data.vy;
            if (data.entering && Math.abs(r.position.x) <= screenLimitX) data.entering = false;
            if (data.block) {
                // קוביית אבן: כמעט זקופה, מתנדנדת קלות ונוטה לכיוון התנועה (הפאה החרוטה והמספר מול השחקן)
                const tt = time * 0.001 + data.ph;
                data.lean += (THREE.MathUtils.clamp(-data.vx * 0.8, -0.06, 0.06) - data.lean) * 0.08;
                r.rotation.set(Math.sin(tt * 1.3) * 0.025, 0, data.lean + Math.sin(tt * 1.1) * 0.02);   // פאה חזיתית ישר מול השחקן
            } else {
                data.rotZ = -data.vx / data.size * 0.9;     // גולל לכיוון התנועה
                r.rotation.x += data.rotX;
                r.rotation.y += data.rotY;
                r.rotation.z += data.rotZ;
            }

            // צל מגע דינמי: כשהסלע עולה, הצל קטן ונחלש.
            if (data.contactShadow) {
                const shadow = data.contactShadow;
                const heightAboveGround = Math.max(0, r.position.y - data.size);
                const squash = THREE.MathUtils.clamp(
                    1.0 - heightAboveGround * 0.055,
                    0.34,
                    1.0
                );

                shadow.position.x = r.position.x;
                shadow.position.z = r.position.z;
                shadow.scale.set(
                    data.size * (0.90 + squash * 0.18),
                    data.size * (0.42 + squash * 0.10),
                    1
                );
                shadow.material.opacity = THREE.MathUtils.clamp(
                    0.20 - heightAboveGround * 0.010,
                    0.055,
                    0.20
                );
            }

            // ==================================
            // קפיצות מהקרקע
            // ==================================
            if (r.position.y - data.size < 0.2) {
                r.position.y = 0.2 + data.size;
                data.vy = data.bounceVy;                               // תמיד אותו גובה קפיצה (בלי איבוד אנרגיה)
                data.vx = (Math.sign(data.vx) || 1) * data.speedX;     // מהירות אופקית קבועה
                spawnDustBurst(r.position.x, 0.25, r.position.z);
            }

            // ==================================
            // גבולות X
            // ==================================
            if (!data.entering && Math.abs(r.position.x) > screenLimitX) {
                data.vx *= -1;
                r.position.x = Math.sign(r.position.x) * screenLimitX;
            }

            // התנגשות בין כל זוגות הסלעים: מבוצעת פעם אחת בכל פריים.
            // כך סלעים שנפגשים באמת דוחפים, מפרידים ומעבירים תנע אחד לשני.
            if (rIdx === 0 && ROCK_COLLIDE_EACH_OTHER) {
                resolveRockRockCollisions();
            }

            // ==================================
            // פגיעה של כדור בסלע
            // ==================================
            for (let bIdx = bullets.length - 1; bIdx >= 0; bIdx--) {
                const b = bullets[bIdx];

                if (b.position.distanceTo(r.position) < data.size * 0.88) {
                    scene.remove(b);
                    bullets.splice(bIdx, 1);

                    // רקטות וברק: הנזק מחושב אחרי הלולאה (פיצוץ באזור / קפיצה בין סלעים)
                    const wtype = b.userData && b.userData.weapon;
                    if (wtype === 'rocket' || wtype === 'lightning') {
                        pendingWeaponHits.push({ type: wtype, rock: r, x: b.position.x, y: b.position.y });
                        data.flash = 1;
                        playSound('hit');
                        continue;
                    }

                    const shotDmg = Math.max(1, Math.round(firePower * ((b.userData && b.userData.dmgMult) || 1)));
                    data.hp -= shotDmg;
                    data.flash = 1;
                    score += shotDmg;
                    spawnImpactBurst(r.position.x, r.position.y, r.position.z);
                    playSound('hit');

                    if (data.hp <= 0) {
                        if (Math.random() > 0.3) spawnCoin(r.position.x, r.position.y);

                        splitRockIntoChildren(r, data);
                        missionOnRock();

                        removeRock(r, rIdx);
                        updateUI();
                        break;
                    } else {
                        updateRockLabel(r);
                    }
                }
            }

            if (!rocks[rIdx]) continue;

            // ==================================
            // פגיעה בתותח
            // ==================================
            const cannonImpact = data.isBoss ? 0 : collideRockWithCannon(r, cannonColVx);   // הבוס לא נוגע בתותח
            if (cannonImpact > 0.02 && data.hitCooldown <= 0) {
                playerHp -= 8;   // נזק לפגיעה (היה 10)
                data.hitCooldown = 24;
                cannonRecoil = -0.08;
                suspensionKick(0.032, 0);
                spawnDustBurst(r.position.x, Math.max(0.3, r.position.y - data.size * 0.5), 0);
                updateUI();

                if (playerHp <= 0) {
                    triggerGameOver();
                    return;
                }
            }
        }

        processWeaponHits();

        // ==========================================
        // מטבעות - שאיבה אוטומטית כברירת מחדל
        // ==========================================
        // כל מטבע שנוצר במשחק נשאב אוטומטית ומהר אל התותח.
        for (let cIdx = droppedCoins.length - 1; cIdx >= 0; cIdx--) {
            const c = droppedCoins[cIdx];

            const targetX = cannonGroup.position.x;
            const targetY = cannonGroup.position.y + 1.05;
            const targetZ = 0.58;

            const dx = targetX - c.position.x;
            const dy = targetY - c.position.y;
            const dz = targetZ - c.position.z;
            const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

            // שאיבה מהירה וברורה: רחוק = מהיר יותר, קרוב = מעט עדין יותר.
            const suctionSpeed = Math.min(
                0.42,
                0.14 + distance * 0.055
            );

            if (distance > 0.001) {
                c.position.x += (dx / distance) * suctionSpeed;
                c.position.y += (dy / distance) * suctionSpeed;
                c.position.z += (dz / distance) * suctionSpeed;
            }

            // סיבוב 3D בזמן השאיבה.
            c.userData.spin += 0.13;
            c.userData.bob += 0.08;
            c.rotation.y = c.userData.spin;
            c.rotation.z = Math.sin(c.userData.bob) * 0.10;

            // הגעה לאזור הכיפה = איסוף מיידי.
            if (distance <= 0.82) {
                coins += 5;
                missionOnCoin(5);
                playSound('coin');
                disposeCoin(c);
                droppedCoins.splice(cIdx, 1);
                updateUI();
                continue;
            }

            // Fail-safe נגד מטבע שאבד בגלל מצב קצה.
            if (
                c.position.y < -2 ||
                !Number.isFinite(c.position.x) ||
                !Number.isFinite(c.position.y) ||
                !Number.isFinite(c.position.z)
            ) {
                coins += 5;
                missionOnCoin(5);
                playSound('coin');
                disposeCoin(c);
                droppedCoins.splice(cIdx, 1);
                updateUI();
            }
        }

        updateEffects();
        updateWeaponFx();
        updateBossFx();
        startNextWave();

        // מצלמת 3D דינמית: זום אאוט (יותר חלל נסיעה) + מעקב אחרי התותח
        // שמתחיל כשהוא מתקרב לקצה ימין/שמאל.
        const cannonX = cannonGroup.position.x;

        // מרחק שעבר את "אזור המרכז" (55% מהגבול) — רק שם המצלמה מתחילה לעקוב חזק.
        const edgeStart = screenLimitX * 0.55;
        const edgeOver = Math.sign(cannonX) * Math.max(0, Math.abs(cannonX) - edgeStart);

        // במפת טפט המצלמה כמעט לא זזה (רק כמה שצריך כדי שהתותח לא ייחתך בקצה), כדי שהעולם יישאר צמוד לתמונה
        const cameraTargetX = mapUsesWallpaper ? edgeOver * 0.55 : cannonX * 0.10 + edgeOver * 1.15;
        const cameraTargetY = CAM_BASE_Y + 0.2 + Math.abs(cannonX) * 0.035;
        const cameraTargetZ = CAM_BASE_Z + 0.2 + Math.abs(cannonX) * 0.045;

        camera.position.x += (cameraTargetX - camera.position.x) * 0.06;
        camera.position.y += (cameraTargetY - camera.position.y) * 0.035;
        camera.position.z += (cameraTargetZ - camera.position.z) * 0.035;

        const lookX = mapUsesWallpaper ? edgeOver * 0.35 : cannonX * 0.08 + edgeOver * 0.75;
        const lookY = 2.45 + cannonRecoil * 0.15;
        const lookZ = -8.1;

        if (camShake > 0) { const k = camShake * camShake * 0.35; camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k; }
        camera.lookAt(lookX, lookY, lookZ);
        if (mapUsesWallpaper) { camera.updateMatrixWorld(); panWallpaper(); }

        if (CLASSIC_TOON) updatePaintUniforms();
        updateContactShadows();
        renderer.render(scene, camera);
    }

    // ==========================================
    // מסך מלא + מניעת זום
    // ==========================================

    // מניעת זום בלחיצה כפולה ובצביטה (לא פוגע בלחיצות על כפתורים)
    document.documentElement.style.touchAction = 'pan-x pan-y';
    document.body.style.touchAction = 'pan-x pan-y';
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(type => {
        document.addEventListener(type, e => e.preventDefault(), { passive: false });
    });
    document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });

    // בקשת מסך מלא פעם אחת בלבד, ולא בכל לחיצה
    let fullscreenTried = false;
    document.addEventListener('click', () => {
        if (fullscreenTried) return;
        fullscreenTried = true;
        const el = document.documentElement;
        if (!document.fullscreenElement && el.requestFullscreen) {
            el.requestFullscreen({ navigationUI: 'hide' })
                .then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('portrait'))
                .catch(() => {});
        }
    });

    // סנכרון גודל ה-canvas והמצלמה לגודל המסך האמיתי
    function syncViewport() {
        // גובה אמיתי אחד לכל המסך (ה-CSS משתמש ב-var(--app-h) לרקע, לתפריט ולקנבס)
        document.documentElement.style.setProperty('--app-h', window.innerHeight + 'px');
        updateCameraForDevice();
        updateMobileViewportState();
        // setSize(..., false) לא מעדכן את ה-style של ה-canvas, אז עושים את זה ידנית
        renderer.domElement.style.width = window.innerWidth + 'px';
        renderer.domElement.style.height = window.innerHeight + 'px';
    }

    window.addEventListener('resize', syncViewport);
    document.addEventListener('fullscreenchange', () => {
        syncViewport();
        setTimeout(syncViewport, 150);
    });
    window.addEventListener('orientationchange', () => {
        setTimeout(syncViewport, 120);
    });
    // חזרה אחורה / חזרה לדף מהזיכרון, ושינויי סרגל הכתובת בטלפון
    window.addEventListener('pageshow', () => {
        syncViewport();
        setTimeout(syncViewport, 150);
    });
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', syncViewport);
    }
    syncViewport();

    // הכנה מראש: מציירים פעם אחת את כל חלקי שני התותחים (גם המוסתרים) לתמונה זעירה בזמן הטעינה.
    // כך כל התמונות והאפקטים כבר מוכנים בכרטיס הגרפיקה, ואין עצירה כשתותח מופיע בפעם הראשונה.
    (function prewarmCannons() {
        try {
            const saved = [];
            cannonGroup.traverse(o => { saved.push([o, o.visible]); o.visible = true; });
            const rt = new THREE.WebGLRenderTarget(4, 4);
            renderer.setRenderTarget(rt);
            renderer.render(scene, camera);
            renderer.setRenderTarget(null);
            rt.dispose();
            saved.forEach(([o, v]) => { o.visible = v; });
        } catch (e) { /* לא קריטי */ }
    })();
    animate(0);
});