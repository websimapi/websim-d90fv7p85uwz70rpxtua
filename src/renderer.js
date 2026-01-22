export const renderBackground = (canvas) => {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    let chars = "01010101010101HASH0101PROOF0101WORK0101HONESTY0101";
    chars = chars.split("");
    
    const fontSize = 14;
    let columns = 0;
    let drops = [];

    const resize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        columns = canvas.width / fontSize;
        drops = [];
        for (let x = 0; x < columns; x++) drops[x] = 1;
    };
    
    window.addEventListener('resize', resize);
    resize();

    const draw = () => {
        ctx.fillStyle = "rgba(9, 9, 11, 0.05)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#10b981"; // Emerald
        ctx.font = fontSize + "px 'JetBrains Mono'";

        for (let i = 0; i < drops.length; i++) {
            const text = chars[Math.floor(Math.random() * chars.length)];
            const x = i * fontSize;
            const y = drops[i] * fontSize;

            // Vary opacity randomly for glitch effect
            ctx.globalAlpha = Math.random() > 0.9 ? 0.8 : 0.1;
            ctx.fillText(text, x, y);

            if (y > canvas.height && Math.random() > 0.975) {
                drops[i] = 0;
            }
            drops[i]++;
        }
        requestAnimationFrame(draw);
    };

    const animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
};