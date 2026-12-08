/*
 * 실적신고 강습회 소책자 — 클로드 디자인 캔버스 → Illustrator 변환본
 * 자동 생성: 2026-12-08 02:52  (ir_to_jsx.py)
 * 손으로 고치지 말 것. 캔버스를 고치고 다시 생성한다.
 *
 * 면 2개 · 1px = 0.75pt (96dpi) · 재단 210x297mm · 재단여백 3mm
 */
var __here = null;
try { if ($.fileName) __here = File($.fileName).parent; } catch (e) {}
var __tpl = __here ? File(__here + "/guidebook-A4-template.jsx") : null;
if (__tpl && !__tpl.exists && __here.parent) {
  var __up = File(__here.parent + "/guidebook-A4-template.jsx");
  if (__up.exists) { __tpl = __up; }
}
if (!__tpl || !__tpl.exists) {
  alert("guidebook-A4-template.jsx \uB97C \uCC3E\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.\n"
      + "\uC774 \uC2A4\uD06C\uB9BD\uD2B8\uC640 \uAC19\uC740 \uD3F4\uB354\uC5D0 \uB450\uC138\uC694.");
  throw new Error("template not found");
}
$.evalFile(__tpl);

/* 줄 길이 맞추기.
 * 꺼두면 Pretendard 본래 자간으로 흐른다(권장).
 * 켜면 각 줄이 캔버스에서 잰 폭과 같아지도록 자간을 미세 조정한다.
 * Illustrator 의 폭 측정 기준이 브라우저와 달라 과보정될 수 있으니,
 * 줄 끝이 눈에 띄게 어긋날 때만 켠다. */
var FIT_LINE_WIDTH = false;

function draw(lay, items) {
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    if (it[0] == "R") {
      GB.rect(lay, it[1], it[2], it[3], it[4], it[5], it[6]);
    } else if (it[0] == "L") {
      GB.line(lay, it[1], it[2], it[3], it[4], it[5], it[6], it[7]);
    } else {
      GB.text(lay, it[1], it[2], it[3], {
        font: it[4], size: it[5], tracking: it[6],
        swatch: it[7], opacity: it[8],
        targetW: FIT_LINE_WIDTH ? it[9] : 0
      });
    }
  }
}

GB.begin({ pages: 2, cols: 2 });


/* ---- 1. p1 표지 ---- */
GB.page(0);
GB.guides(1);
var L1 = GB.layer("01 p1 \uD45C\uC9C0");
draw(L1, [
["R",-3,-3,216,18.018,"\uB2E4\uD06C \uB124\uC774\uBE44",1],
["R",14.777,116.527,180.446,0.794,"\uB2E4\uD06C \uB124\uC774\uBE44",1],
["R",14.777,209.379,180.446,0.265,"\uD45C \uBA38\uB9AC",1],
["R",14.777,165.888,180.446,0.265,"\uD45C \uBC14\uD0D5",1],
["R",14.777,270.87,63.463,0.529,"\uB2E4\uD06C \uB124\uC774\uBE44",1],
["R",77.711,270.87,0.529,10.848,"\uB2E4\uD06C \uB124\uC774\uBE44",1],
["R",14.777,281.189,63.463,0.529,"\uB2E4\uD06C \uB124\uC774\uBE44",1],
["R",14.777,270.87,0.529,10.848,"\uB2E4\uD06C \uB124\uC774\uBE44",1],
["L",138.602,259.096,195.223,259.096,"\uD45C \uBA38\uB9AC",0.2646,[0.7937,0.5292]],
["L",195.091,258.964,195.091,276.426,"\uD45C \uBA38\uB9AC",0.2646,[0.7937,0.5292]],
["L",138.602,276.294,195.223,276.294,"\uD45C \uBA38\uB9AC",0.2646,[0.7937,0.5292]],
["L",138.734,258.964,138.734,276.426,"\uD45C \uBA38\uB9AC",0.2646,[0.7937,0.5292]],
["T",14.777,9.197,"\uC5F0\uAC04 \uC2E0\uACE0 \uAE30\uD55C\uBD80\uD130 \uB9E4\uB2EC \uBC18\uBCF5 \uC5C5\uBB34, \uD5F7\uAC08\uB9B4 \uC218 \uC788\uB294 \uD3EC\uC778\uD2B8\uAE4C\uC9C0","Pretendard-Medium",13.5,-11,"\uC885\uC774 \uD770\uC0C9",1,112.737],
["T",179.149,8.8,"2027\uB144\uD310","Pretendard-Regular",11.25,0,"\uD45C \uBA38\uB9AC",1,16.073],
["T",14.777,56.293,"\uAC74\uC124\uC5C5","Pretendard-Black",55.5,-38,"\uC81C\uBAA9 K100",1,48.543],
["T",14.777,78.994,"\uB178\uBB34\uAD00\uB9AC \uAC00\uC774\uB4DC\uBD81","Pretendard-Black",55.5,-38,"\uC81C\uBAA9 K100",1,132.97],
["T",14.777,128.709,"\uC0C1\uBC18\uAE30","Pretendard-Bold",12,31,"\uB77C\uBCA8",1,11.373],
["T",14.777,140.88,"1/31","Pretendard-Black",20.25,-37,"\uB2E4\uD06C \uB124\uC774\uBE44",1,13.428],
["T",14.777,148.024,"\uC911\uC18C\uAE30\uC5C5 \uC0AC\uC5C5\uC8FC","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,21.675],
["T",14.777,152.813,"\uB4F1\uAE09\uC2E0\uACE0","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,11.894],
["T",45.336,140.88,"2/15","Pretendard-Black",20.25,-37,"\uC8FC\uD669",1,14.362],
["T",45.336,148.024,"\uAC74\uC124\uACF5\uC0AC","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,11.894],
["T",45.336,152.813,"\uAE30\uC131\uC2E4\uC801 \uC2E0\uACE0","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,18.703],
["T",75.896,140.88,"3/31","Pretendard-Black",20.25,-37,"\uC8FC\uD669",1,14.614],
["T",75.896,148.024,"\uACE0\uC6A9\u00B7\uC0B0\uC7AC \uBCF4\uC218\uCD1D\uC561","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,25.52],
["T",75.896,152.813,"\uAC1C\uC0B0\u00B7\uD655\uC815\uBCF4\uD5D8\uB8CC","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,21.683],
["T",106.455,140.88,"4/15","Pretendard-Black",20.25,-37,"\uB2E4\uD06C \uB124\uC774\uBE44",1,14.738],
["T",106.455,148.024,"\uC2E4\uC801\uC2E0\uACE0 \uC7AC\uBB34\uC81C\uD45C","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,24.648],
["T",106.455,152.813,"(\uBC95\uC778)","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,8.293],
["T",106.455,157.628,"\uC815\uC0B0 \uCC29\uC624\uC790 \uBCC0\uACBD","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,22.539],
["T",137.015,140.88,"5/15","Pretendard-Black",20.25,-37,"\uC8FC\uD669",1,14.515],
["T",137.015,148.024,"\uC790\uC9C4\uC2E0\uACE0","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,11.894],
["T",137.015,152.813,"\uBD84\uD560\uB0A9\uBD80 2\uAE30","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,17.748],
["T",167.574,140.88,"5/31","Pretendard-Black",20.25,-37,"\uB2E4\uD06C \uB124\uC774\uBE44",1,14.565],
["T",167.574,148.024,"\uC2E4\uC801\uC2E0\uACE0","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,11.894],
["T",167.574,152.813,"\uC7AC\uBB34\uC81C\uD45C(\uAC1C\uC778)","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,20.183],
["T",14.777,175.937,"\uD558\uBC18\uAE30","Pretendard-Bold",12,31,"\uB77C\uBCA8",1,11.373],
["T",14.777,188.108,"7/1","Pretendard-Black",20.25,-37,"\uB2E4\uD06C \uB124\uC774\uBE44",1,9.757],
["T",14.777,195.252,"\uAD6D\uBBFC\uC5F0\uAE08 \uAE30\uC900\uC18C\uB4DD\uC6D4\uC561","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,30.592],
["T",14.777,200.067,"\uC0C1\u00B7\uD558\uD55C \uC870\uC815","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,16.603],
["T",60.616,188.108,"8/15","Pretendard-Black",20.25,-37,"\uB2E4\uD06C \uB124\uC774\uBE44",1,14.66],
["T",60.616,195.252,"\uC790\uC9C4\uC2E0\uACE0","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,11.894],
["T",60.616,200.067,"\uBD84\uD560\uB0A9\uBD80 3\uAE30","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,17.851],
["T",106.455,188.108,"11/15","Pretendard-Black",20.25,-37,"\uB2E4\uD06C \uB124\uC774\uBE44",1,16.603],
["T",106.455,195.252,"\uC790\uC9C4\uC2E0\uACE0","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,11.894],
["T",106.455,200.067,"\uBD84\uD560\uB0A9\uBD80 4\uAE30","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,17.876],
["T",152.294,188.108,"12/31","Pretendard-Black",20.25,-37,"\uB2E4\uD06C \uB124\uC774\uBE44",1,17.632],
["T",152.294,195.252,"\uAC74\uAC15\uAC80\uC9C4","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,11.894],
["T",152.294,200.067,"\uB9C8\uAC10","Pretendard-Regular",9.75,0,"\uBCF8\uBB38 K85",1,5.949],
["T",19.54,277.749,"4\uB300\uBCF4\uD5D8 \u00B7 \uD1F4\uC9C1\uACF5\uC81C \uB2F4\uB2F9\uC790 \uD544\uB3C5\uC11C","Pretendard-Bold",12,-19,"\uB2E4\uD06C \uB124\uC774\uBE44",1,53.938],
["T",157.875,268.885,"[\uAE40\uBC18\uC7A5 \uB85C\uACE0]","Pretendard-Regular",9.75,0,"\uB77C\uBCA8",1,18.074],
["T",147.664,282.511,"\uAC74\uC124\uC5C5 4\uB300\uBCF4\uD5D8 \u00B7 \uD1F4\uC9C1\uACF5\uC81C \uD574\uACB0\uC0AC","Pretendard-Medium",10.5,-14,"\uBCF8\uBB38 K85",1,47.559]
]);
L1.zOrder(ZOrderMethod.SENDTOBACK);

/* ---- 2. p2 2027년 달라지는 것 ---- */
GB.page(1);
GB.guides(2);
var L2 = GB.layer("02 p2 2027\uB144 \uB2EC\uB77C\uC9C0\uB294 \uAC83");
draw(L2, [
["R",206.335,-3,6.665,303,"\uC8FC\uD669",1],
["R",14.777,29.57,178.858,0.265,"\uD45C \uBA38\uB9AC",1],
["R",193.371,29.57,0.265,54.124,"\uD45C \uBA38\uB9AC",1],
["R",14.777,83.429,178.858,0.265,"\uD45C \uBA38\uB9AC",1],
["R",14.777,29.57,1.323,54.124,"\uC8FC\uD669",1],
["R",21.392,35.126,14.61,5.292,"\uC8FC\uD669",1],
["R",14.777,86.604,178.858,0.265,"\uD45C \uBA38\uB9AC",1],
["R",193.371,86.604,0.265,48.014,"\uD45C \uBA38\uB9AC",1],
["R",14.777,134.353,178.858,0.265,"\uD45C \uBA38\uB9AC",1],
["R",14.777,86.604,1.323,48.014,"\uC8FC\uD669",1],
["R",21.392,92.16,15.164,5.292,"\uC8FC\uD669",1],
["R",14.777,137.528,87.577,0.265,"\uD45C \uBA38\uB9AC",1],
["R",102.09,137.528,0.265,55.372,"\uD45C \uBA38\uB9AC",1],
["R",14.777,192.636,87.577,0.265,"\uD45C \uBA38\uB9AC",1],
["R",14.777,137.528,1.323,55.372,"\uB2E4\uD06C \uB124\uC774\uBE44",1],
["R",21.392,142.026,14.61,5.292,"\uB2E4\uD06C \uB124\uC774\uBE44",1],
["R",106.058,137.528,87.577,0.265,"\uD45C \uBA38\uB9AC",1],
["R",193.371,137.528,0.265,55.372,"\uD45C \uBA38\uB9AC",1],
["R",106.058,192.636,87.577,0.265,"\uD45C \uBA38\uB9AC",1],
["R",106.058,137.528,1.323,55.372,"\uB2E4\uD06C \uB124\uC774\uBE44",1],
["R",112.673,142.026,14.61,5.292,"\uB2E4\uD06C \uB124\uC774\uBE44",1],
["R",14.777,195.811,178.858,12.803,"\uC605\uC740 \uBE14\uB8E8",1],
["R",14.777,234.44,178.858,0.794,"\uB2E4\uD06C \uB124\uC774\uBE44",1],
["L",44.212,250.183,87.542,250.183,"\uD45C \uBA38\uB9AC",0.2646,[0,0.5292]],
["L",132.785,250.183,186.19,250.183,"\uD45C \uBA38\uB9AC",0.2646,[0,0.5292]],
["L",45.258,261.274,92.209,261.274,"\uD45C \uBA38\uB9AC",0.2646,[0,0.5292]],
["L",140.487,261.274,186.376,261.274,"\uD45C \uBA38\uB9AC",0.2646,[0,0.5292]],
["L",45.258,272.366,92.205,272.366,"\uD45C \uBA38\uB9AC",0.2646,[0,0.5292]],
["L",145.589,272.366,179.77,272.366,"\uD45C \uBA38\uB9AC",0.2646,[0,0.5292]],
["L",40.161,283.458,91.155,283.458,"\uD45C \uBA38\uB9AC",0.2646,[0,0.5292]],
["L",135.535,283.458,184.573,283.458,"\uD45C \uBA38\uB9AC",0.2646,[0,0.5292]],
["T",14.777,21.103,"2027\uB144","Pretendard-Black",25.5,-44,"\uC8FC\uD669",1,28.703],
["T",47.184,21.103,"\uC774\uB807\uAC8C \uB2EC\uB77C\uC9D1\uB2C8\uB2E4","Pretendard-Black",25.5,-44,"\uC81C\uBAA9 K100",1,60.585],
["T",23.508,38.83,"1/1 \uC2DC\uD589","Pretendard-Bold",9,0,"\uC885\uC774 \uD770\uC0C9",1,10.377],
["T",38.648,38.83,"\uC0C1\uC6A9 \uAC04\uC774\uC9C0\uAE09\uBA85\uC138\uC11C, \uBC18\uAE30 \u2192","Pretendard-Black",15,-30,"\uC81C\uBAA9 K100",1,57.481],
["T",97.124,38.83,"\uB9E4\uC6D4","Pretendard-Black",15,-30,"\uC8FC\uD669",1,8.83],
["T",106.947,38.83,"\uC81C\uCD9C","Pretendard-Black",15,-30,"\uC81C\uBAA9 K100",1,8.835],
["T",21.392,47.032,"2027. 1. 1.","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,15.755],
["T",38.077,47.032,"\uC9C0\uAE09\uBD84\uBD80\uD130","Pretendard-Bold",10.5,0,"\uBCF8\uBB38 K85",1,16.007],
["T",55.01,47.032,"\uC0C1\uC6A9\uADFC\uB85C\uC790 \uADFC\uB85C\uC18C\uB4DD \uAC04\uC774\uC9C0\uAE09\uBA85\uC138\uC11C\uB97C","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,56.286],
["T",112.227,47.032,"\uC9C0\uAE09\uC6D4\uC758 \uB2E4\uC74C \uB2EC \uB9D0\uC77C\uAE4C\uC9C0 \uB9E4\uC6D4","Pretendard-Bold",10.5,0,"\uBCF8\uBB38 K85",1,45.033],
["T",158.185,47.032,"\uC81C\uCD9C\uD569\uB2C8\uB2E4(\uC77C\uC6A9\uC740","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,26.88],
["T",21.392,53.144,"\uC885\uC804\uACFC \uB3D9\uC77C\uD558\uAC8C \uB9E4\uC6D4).","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,32.874],
["T",21.392,59.256,"\u00B7 \uBBF8\uC81C\uCD9C \uAC00\uC0B0\uC138","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,22.01],
["T",44.332,59.256,"\uC9C0\uAE09\uAE08\uC561\uC758 0.25%","Pretendard-Bold",10.5,0,"\uBCF8\uBB38 K85",1,28.385],
["T",73.643,59.256,"(\uC9C0\uC5F0 \uC81C\uCD9C 0.125%)","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,29.141],
["T",21.392,65.368,"\u00B7","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,0.943],
["T",23.264,65.368,"\uD55C\uC2DC \uD2B9\uB840","Pretendard-Bold",10.5,0,"\uBCF8\uBB38 K85",1,13.659],
["T",37.85,65.368,"\u2014 2027\uB144 \uC9C0\uAE09\uBD84\uC740 \uC885\uC804 \uBC18\uAE30 \uAE30\uD55C\uAE4C\uC9C0 \uB0B4\uBA74 \uAC00\uC0B0\uC138 \uBA74\uC81C. \uC6D0\uCC9C\uC138 \uBC18\uAE30\uB0A9\uBD80 \uC0AC\uC5C5\uC790\uB294 2028\uB144 \uC9C0\uAE09\uBD84\uAE4C","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,149.221],
["T",21.392,71.48,"\uC9C0 \uC801\uC6A9","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,10.534],
["T",21.392,77.592,"\u00B7 \uADFC\uAC70: \uC18C\uB4DD\uC138\uBC95 \u00A7164\uC7583","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,37.509],
["T",23.508,95.874,"1/8 \uC2DC\uD589","Pretendard-Bold",9,0,"\uC885\uC774 \uD770\uC0C9",1,10.931],
["T",39.202,95.874,"\uC804\uC790\uCE74\uB4DC \uB2E8\uB9D0\uAE30","Pretendard-Black",15,-30,"\uC81C\uBAA9 K100",1,31.899],
["T",72.092,95.874,"\uACFC\uD0DC\uB8CC \uC2E0\uC124","Pretendard-Black",15,-30,"\uC8FC\uD669",1,23.068],
["T",21.392,104.076,"\uB2E8\uB9D0\uAE30 \uC124\uCE58\u00B7\uC6B4\uC601 \uC758\uBB34\uAC00 \uBC95\uB960\uB85C \uC62C\uB77C\uAC00\uACE0 \uC704\uBC18 \uC2DC \uACFC\uD0DC\uB8CC\uAC00 \uC0DD\uAE41\uB2C8\uB2E4.","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,98.954],
["T",121.276,104.076,"\uC124\uCE58 \uAE30\uD55C\uC740 \uCC29\uACF5\uC77C \uC804\uC77C\uAE4C\uC9C0","Pretendard-Bold",10.5,0,"\uBCF8\uBB38 K85",1,40.977],
["T",162.253,104.076,", \uC900\uACF5\uC77C\uAE4C\uC9C0 \uC6B4\uC601","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,25.222],
["T",21.392,110.188,"\uD574\uC57C \uD569\uB2C8\uB2E4.","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,17.88],
["T",21.392,116.3,"\u00B7 \uACFC\uD0DC\uB8CC","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,11.476],
["T",33.798,116.3,"1\uCC28 100 \u00B7 2\uCC28 200 \u00B7 3\uCC28 \uC774\uC0C1 300\uB9CC \uC6D0","Pretendard-Bold",10.5,0,"\uBCF8\uBB38 K85",1,59.585],
["T",21.392,122.386,"\u00B7 \uC124\uCE58 \uC608\uC678(\uC571 \uB300\uCCB4 \uAC00\uB2A5) \u2014 \uACF5\uC0AC\uC608\uC815\uAE08\uC561","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,60.61],
["T",82.932,122.386,"3\uC5B5 \uC6D0 \uBBF8\uB9CC","Pretendard-Bold",10.5,0,"\uBCF8\uBB38 K85",1,16.88],
["T",100.738,122.386,"/ \uACF5\uC0AC\uAE30\uAC04","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,14.978],
["T",116.646,122.386,"60\uC77C \uC774\uB0B4","Pretendard-Bold",10.5,0,"\uBCF8\uBB38 K85",1,15.284],
["T",132.856,122.386,"/ \uC7A5\uAD00 \uACE0\uC2DC \uACF5\uC0AC","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,23.238],
["T",21.392,128.497,"\u00B7 \uADFC\uAC70: \uAC74\uC124\uADFC\uB85C\uC790\uBC95 \u00A713\u2464\u00B7\u00A726\u24618\uC7582 \u00B7 \uC2DC\uD589\uB839 \uAC1C\uC815(2026.12. \uD655\uC815 \uC608\uC815)","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,108.516],
["T",23.508,145.722,"1/1 \uC2DC\uD589","Pretendard-Bold",9,0,"\uC885\uC774 \uD770\uC0C9",1,10.377],
["T",21.392,153.924,"\uCD5C\uC800\uC784\uAE08","Pretendard-Black",14.25,-32,"\uC81C\uBAA9 K100",1,16.747],
["T",21.392,165.83,"10,700\uC6D0","Pretendard-Black",22.5,-40,"\uB2E4\uD06C \uB124\uC774\uBE44",1,31.754],
["T",55.792,165.83,"\u25B2 380\uC6D0 (3.7%)","Pretendard-Bold",11.25,0,"\uC8FC\uD669",1,29.642],
["T",21.392,174.561,"2026\uB144 10,320\uC6D0 \u2192 2027\uB144 10,700\uC6D0","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,59.639],
["T",21.392,180.673,"\uC6D4 \uD658\uC0B0","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,10.534],
["T",32.856,180.673,"2,236,300\uC6D0","Pretendard-Bold",10.5,0,"\uBCF8\uBB38 K85",1,21.663],
["T",54.518,180.673,"(\uC8FC 40\uC2DC\uAC04\u00B7209\uC2DC\uAC04)","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,31.457],
["T",21.392,186.785,"\uC5C5\uC885\u00B7\uADDC\uBAA8 \uAD6C\uBD84 \uC5C6\uC774 \uB3D9\uC77C \uC801\uC6A9","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,43.078],
["T",114.79,145.722,"1/1 \uC2DC\uD589","Pretendard-Bold",9,0,"\uC885\uC774 \uD770\uC0C9",1,10.377],
["T",112.673,153.924,"\uAD6D\uBBFC\uC5F0\uAE08 \uBCF4\uD5D8\uB8CC\uC728","Pretendard-Black",14.25,-32,"\uC81C\uBAA9 K100",1,34.425],
["T",112.673,165.83,"10.0%","Pretendard-Black",22.5,-40,"\uB2E4\uD06C \uB124\uC774\uBE44",1,23.474],
["T",138.792,165.83,"\u25B2 0.5%p","Pretendard-Bold",11.25,0,"\uC8FC\uD669",1,17.243],
["T",112.673,174.561,"2026\uB144 9.5% \u2192 2027\uB144 10.0%","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,49.39],
["T",112.673,180.673,"\uADFC\uB85C\uC790 4.75% \u2192","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,25.338],
["T",138.941,180.673,"5.0%","Pretendard-Bold",10.5,0,"\uBCF8\uBB38 K85",1,9.182],
["T",148.123,180.673,"(\uC0AC\uC5C5\uC8FC \uB3D9\uC77C)","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,19.464],
["T",112.673,186.785,"2033\uB144 13%\uAE4C\uC9C0 \uB9E4\uB144 0.5%p \uC778\uC0C1","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,52.743],
["T",20.069,203.48,"\uAC74\uAC15\uBCF4\uD5D8 7.19%","Pretendard-Bold",10.5,0,"\uB2E4\uD06C \uB124\uC774\uBE44",1,23.734],
["T",44.729,203.48,"\u2014 2026\uB144\uACFC \uB3D9\uC77C(\uB3D9\uACB0)","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,35.971],
["T",88.108,203.48,"\uACE0\uC6A9\uBCF4\uD5D8\uB8CC\uC728","Pretendard-Bold",10.5,0,"\uB2E4\uD06C \uB124\uC774\uBE44",1,19.211],
["T",108.245,203.48,"\u2014 \uACE0\uC6A9\uB178\uB3D9\uBD80\uC5D0\uC11C","Pretendard-Regular",10.5,0,"\uBCF8\uBB38 K85",1,26.888],
["T",136.064,203.48,"\uC778\uC0C1 \uCD94\uC9C4 \uC911","Pretendard-Bold",10.5,0,"\uBCF8\uBB38 K85",1,17.715],
["T",14.777,243.168,"\uAC00\uC774\uB4DC\uBD81 \uAD6C\uC131","Pretendard-Bold",11.25,33,"\uB77C\uBCA8",1,22.423],
["T",14.777,250.312,"\uC5F0\uAC04 \uB178\uBB34\uAD00\uB9AC \uC77C\uC815","Pretendard-Bold",10.5,0,"\uB2E4\uD06C \uB124\uC774\uBE44",1,27.318],
["T",89.658,250.312,"3~4\uCABD","Pretendard-Bold",10.12,0,"\uC81C\uBAA9 K100",1,10.05],
["T",14.777,254.545,"\uC0C1 \u00B7 \uD558\uBC18\uAE30 \uD560 \uC77C\uC744 \uD55C\uB208\uC5D0","Pretendard-Regular",8.85,0,"\uB77C\uBCA8",1,31.688],
["T",108.704,250.312,"\uACE0\uC6A9 \u00B7 \uC0B0\uC7AC\uBCF4\uD5D8","Pretendard-Bold",10.5,0,"\uB2E4\uD06C \uB124\uC774\uBE44",1,21.965],
["T",188.306,250.312,"5\uCABD","Pretendard-Bold",10.12,0,"\uC81C\uBAA9 K100",1,5.329],
["T",108.704,254.545,"\uC131\uB9BD \u00B7 \uADFC\uB85C\uC790 \uC2E0\uACE0 \u00B7 \uBCF4\uD5D8\uB8CC \u00B7 \uACFC\uD0DC\uB8CC","Pretendard-Regular",8.85,0,"\uB77C\uBCA8",1,42.933],
["T",14.777,261.398,"\uAC74\uAC15\uBCF4\uD5D8 \u00B7 \uAD6D\uBBFC\uC5F0\uAE08","Pretendard-Bold",10.5,0,"\uB2E4\uD06C \uB124\uC774\uBE44",1,28.364],
["T",94.326,261.398,"6\uCABD","Pretendard-Bold",10.12,0,"\uC81C\uBAA9 K100",1,5.383],
["T",14.777,265.631,"\uC801\uC6A9 \u00B7 \uD0C8\uD1F4 \u00B7 \uADFC\uB85C\uC790 \uC2E0\uACE0 \u00B7 \uC815\uC0B0","Pretendard-Regular",8.85,0,"\uB77C\uBCA8",1,37.538],
["T",108.704,261.398,"\uAC74\uC124\uADFC\uB85C\uC790 \uD1F4\uC9C1\uACF5\uC81C","Pretendard-Bold",10.5,0,"\uB2E4\uD06C \uB124\uC774\uBE44",1,29.666],
["T",188.493,261.398,"7\uCABD","Pretendard-Bold",10.12,0,"\uC81C\uBAA9 K100",1,5.143],
["T",108.704,265.631,"\uAC00\uC785 \u00B7 \uADFC\uB85C\uB0B4\uC5ED \uC2E0\uACE0 \u00B7 \uACF5\uC81C\uBD80\uAE08","Pretendard-Regular",8.85,0,"\uB77C\uBCA8",1,37.877],
["T",14.777,272.51,"\uC18C\uB4DD\uC138 \u00B7 \uC9C0\uAE09\uBA85\uC138\uC11C","Pretendard-Bold",10.5,0,"\uB2E4\uD06C \uB124\uC774\uBE44",1,28.364],
["T",94.322,272.51,"8\uCABD","Pretendard-Bold",10.12,0,"\uC81C\uBAA9 K100",1,5.387],
["T",14.777,276.744,"\uC6D0\uCC9C\uC138 \u00B7 \uC77C\uC6A9\uADFC\uB85C\uC18C\uB4DD \uC6D0\uCC9C\uC9D5\uC218 \uACC4\uC0B0","Pretendard-Regular",8.85,0,"\uB77C\uBCA8",1,44.392],
["T",108.704,272.51,"\uADFC\uB85C\uACC4\uC57D\uC11C \u00B7 \uC784\uAE08\uBA85\uC138\uC11C","Pretendard-Bold",10.5,0,"\uB2E4\uD06C \uB124\uC774\uBE44",1,34.768],
["T",181.886,272.51,"9~10\uCABD","Pretendard-Bold",10.12,0,"\uC81C\uBAA9 K100",1,11.749],
["T",108.704,276.744,"\uC801\uC5B4\uC57C \uD558\uB294 \uAC83\uACFC \uAD50\uBD80 \uBC29\uBC95","Pretendard-Regular",8.85,0,"\uB77C\uBCA8",1,32.808],
["T",14.777,283.596,"\uAE40\uBC18\uC7A5\uC758 \uB178\uD558\uC6B0","Pretendard-Bold",10.5,0,"\uC8FC\uD669",1,23.267],
["T",93.272,283.596,"11\uCABD","Pretendard-Bold",10.12,0,"\uC81C\uBAA9 K100",1,6.437],
["T",14.777,287.83,"4\uB300\uBCF4\uD5D8\uC5D0\uC11C \uC790\uC8FC \uBC1B\uB294 \uC9C8\uBB38","Pretendard-Regular",8.85,0,"\uB77C\uBCA8",1,33.974],
["T",108.704,283.596,"\uADFC\uB85C\uAE30\uC900\uBC95 Q&A","Pretendard-Bold",10.5,0,"\uC8FC\uD669",1,24.714],
["T",186.69,283.596,"12\uCABD","Pretendard-Bold",10.12,0,"\uC81C\uBAA9 K100",1,6.945],
["T",108.704,287.83,"\uC8FC\uD734\uC218\uB2F9 \u00B7 \uC5F0\uCC28 \u00B7 \uD1F4\uC9C1\uAE08 \u00B7 \uD574\uACE0","Pretendard-Regular",8.85,0,"\uB77C\uBCA8",1,36.752]
]);
L2.zOrder(ZOrderMethod.SENDTOBACK);

GB.save((__here + "/booklet.ai"), (__here + "/booklet.pdf"));
var __w = GB.warnings();
if (__w.length) {
  $.writeln("\u2500 \uACBD\uACE0 " + __w.length + "\uAC74 \u2500");
  for (var i = 0; i < __w.length; i++) $.writeln("  " + __w[i]);
}
$.writeln("\uC644\uB8CC: 실적신고 강습회 소책자");
