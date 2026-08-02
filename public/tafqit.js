function tafqit(number) {
    var units = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة"];
    var teens = ["عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"];
    var tens = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
    var hundreds = ["", "مائة", "مائتان", "ثلاثمائة", "أربعمائة", "خمسمائة", "ستمائة", "سبعمائة", "ثمانمائة", "تسعمائة"];

    if (number == 0) return "صفر";

    function convertGroup(n) {
        if (n === 0) return "";
        if (n < 10) return units[n];
        if (n < 20) return teens[n - 10];
        if (n < 100) {
            var u = n % 10;
            var t = Math.floor(n / 10);
            return (u > 0 ? units[u] + " و" : "") + tens[t];
        }
        if (n < 1000) {
            var h = Math.floor(n / 100);
            var r = n % 100;
            return hundreds[h] + (r > 0 ? " و" + convertGroup(r) : "");
        }
        return "";
    }

    // Split into groups of 3
    var groups = [];
    var n = number;
    while (n > 0) {
        groups.push(n % 1000);
        n = Math.floor(n / 1000);
    }

    var result = "";
    var scale = ["", "ألف", "مليون", "مليار", "تريليون"];
    
    // Grammar rules for scales
    // 1000: ألف
    // 2000: ألفان
    // 3-10: آلاف
    // 11+: ألفاً

    for (var i = groups.length - 1; i >= 0; i--) {
        var val = groups[i];
        if (val === 0) continue;

        var text = convertGroup(val);
        var scaleName = scale[i];

        if (result !== "") result += " و";

        if (i === 0) {
            // Ones
            result += text;
        } else if (i === 1) {
            // Thousands
            if (val === 1) result += "ألف";
            else if (val === 2) result += "ألفان";
            else if (val >= 3 && val <= 10) result += units[val] + " آلاف";
            else result += text + " ألفاً";
        } else if (i === 2) {
            // Millions
            if (val === 1) result += "مليون";
            else if (val === 2) result += "مليونان";
            else if (val >= 3 && val <= 10) result += units[val] + " ملايين";
            else result += text + " مليوناً";
        } else if (i === 3) {
            // Billions
            if (val === 1) result += "مليار";
            else if (val === 2) result += "ملياران";
            else if (val >= 3 && val <= 10) result += units[val] + " مليارات";
            else result += text + " ملياراً";
        } else {
            result += text + " " + scaleName;
        }
    }

    return result.trim();
}

window.tafqit = tafqit;
