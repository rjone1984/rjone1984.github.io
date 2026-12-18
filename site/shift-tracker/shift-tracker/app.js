// The browser holds presentation data only. It does not calculate the rota.
const rotaEndpoint = "https://mugcsctxygdcelqrtsgb.supabase.co/functions/v1/rota";
const rotaKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im11Z2NzY3R4eWdkY2VscXJ0c2diIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxMDUyMDEsImV4cCI6MjExMjY4MTIwMX0.JhYOQ18t_xFPDak2GFywtVxkSZZjTK27iMdxWJfrQgE";
const rotaRows = new Map(), rotaWait = new Map();
const teamCodes = ["A","B","C","D","E"], shiftsCodes = new Set(["D","N","O","X"]);
function trackerDateKey(date) {
  return [date.getFullYear(),date.getMonth()+1,date.getDate()]
    .map((p,i)=>String(p).padStart(i?2:4,"0")).join("-");
}
function hasRota(keys){return keys.every(key=>rotaRows.has(key));}
function validateRotaRow(row) {
  return Array.isArray(row)&&row.length===8&&shiftsCodes.has(row[0])&&
    typeof row[1]==="string"&&row[1].length<=72&&/^\d{1,3}\.\d% worked$/.test(row[2])&&
    Number.isInteger(row[3])&&row[3]>=1&&row[3]<=100&&shiftsCodes.has(row[4])&&
    Number.isInteger(row[5])&&row[5]>=0&&row[5]<=140&&["","START","BACK SOON"].includes(row[6])&&
    ["1st","2nd"].includes(row[7]);
}
function loadRota(keys){
  const unique=[...new Set(keys)].sort(), missing=unique.filter(k=>!rotaRows.has(k)&&!rotaWait.has(k));
  if(missing.length){
    const url=rotaEndpoint+"?dates="+encodeURIComponent(missing.join(","));
    const controller=new AbortController(), deadline=setTimeout(()=>controller.abort(),8000);
    const pending=(async()=>{
      const response=await fetch(url,{headers:{Authorization:"Bearer "+rotaKey,apikey:rotaKey},signal:controller.signal,credentials:"omit",redirect:"error"});
      if(!response.ok)throw Error("Rota unavailable");
      const found=await response.json();
      if(found?.version!==1||!found.days||Object.keys(found.days).length!==missing.length||
        !missing.every(k=>teamCodes.every(id=>validateRotaRow(found.days[k]?.[id]))))throw Error("Unexpected rota data");
      for(const key of missing)rotaRows.set(key,found.days[key]);
      // Use only an in-memory cache. It does not ship a rota database to visitors.
      if(rotaRows.size>1000)for(const key of rotaRows.keys()){
        if(!unique.includes(key))rotaRows.delete(key);
        if(rotaRows.size<=750)break;
      }
    })().finally(()=>{clearTimeout(deadline);for(const key of missing)rotaWait.delete(key);});
    for(const key of missing)rotaWait.set(key,pending);
  }
  return Promise.all([...new Set(unique.map(k=>rotaWait.get(k)).filter(Boolean))]);
}
function rotaRow(shift,date){
  const row=rotaRows.get(trackerDateKey(date))?.[shift.id];
  if(!row)throw Error("Rota date not loaded");
  return row;
}
function status(shift,date){return rotaRow(shift,date)[0];}
function cycleStatusForDate(shift,date){return status(shift,date);}
function describeCyclePosition(shift,date){return rotaRow(shift,date)[1];}
function formatCycleCompletion(shift,date){return rotaRow(shift,date)[2];}
function getNextStatusChange(shift,date){
  const row=rotaRow(shift,date);
  return {days:row[3],date:addDays(date,row[3]),status:row[4]};
}
function getDaysUntilLongBreak(shift,date=TODAY){return rotaRow(shift,date)[5];}
function getLongBreakPhaseShort(shift,date){return rotaRow(shift,date)[6];}
function rotaOrdinal(shift,date){return rotaRow(shift,date)[7];}
function rotaDatesForView(){
  const keys=new Set([trackerDateKey(trackerShiftCardsDate())]);
  if(!focusInitialized)keys.add(trackerDateKey(TODAY));
  if(S.tab==="Calendar")for(const date of buildMonthGrid(S.year,S.month))if(date)keys.add(trackerDateKey(date));
  if(S.tab==="Summary")for(let i=0;i<30;i++)keys.add(trackerDateKey(addDays(TODAY,i)));
  if(S.tab==="Christmas & New Year"){
    const year=TODAY.getFullYear();
    for(const [month,day] of [[11,25],[11,26],[11,31],[0,1]]){
      const start=TODAY>new Date(year,month,day)?year+1:year;
      for(let i=0;i<25;i++)keys.add(trackerDateKey(new Date(start+i,month,day)));
    }
  }
  return [...keys];
}
let focusInitialized=false,rotaPaint=0;
function showRotaMessage(message,retry,container){
  const notice=document.createElement("p");notice.className="card";notice.textContent=message;
  notice.setAttribute("role",retry?"alert":"status");
  if(retry){
    const button=document.createElement("button");button.type="button";button.className="today-btn";
    button.textContent="Try again";button.addEventListener("click",retry);notice.append(" ",button);
  }
  container.append(notice);return notice;
}
function renderTrackerApp(){
  const turn=++rotaPaint, dates=rotaDatesForView(),app=document.getElementById("app");
  app.querySelector("#tracker-fetch-notice")?.remove();
  function ready(){
    if(turn!==rotaPaint)return;
    app.removeAttribute("aria-busy");
    if(!focusInitialized){S.focus=getDefaultFocusShift();focusInitialized=true;}
    renderTrackerReady();
  }
  if(hasRota(dates)){ready();return;}
  app.setAttribute("aria-busy","true");
  const notice=showRotaMessage("Loading the rota…",null,app);notice.id="tracker-fetch-notice";
  void loadRota(dates).then(ready,()=>{
    if(turn!==rotaPaint)return;
    app.removeAttribute("aria-busy");notice.remove();
    const error=showRotaMessage("Couldn’t load the rota. Check your connection and try again.",renderTrackerApp,app);
    error.id="tracker-fetch-notice";
  });
}



function addDays(_0x2c8396, _0x1e551f) {
  const _0x93fb19 = new Date(_0x2c8396);
  return _0x93fb19["setDate"](_0x93fb19["getDate"]() + _0x1e551f), _0x93fb19;
}
function daysBetween(_0x518e07, _0x3c58e8) {
  const _0x3f99c6 = {
    "NlTFN": function (_0x3a3132, _0xa7866a) {
      return _0x3a3132 / _0xa7866a;
    }
  };
  return Math["round"](_0x3f99c6["NlTFN"](_0x3c58e8 - _0x518e07, 86400000));
}
function formatShortDate(_0x33d253) {
  const _0x3db708 = { "lIrpu": "short" };
  return _0x33d253["toLocaleDateString"]("en-GB", {
    "weekday": _0x3db708["lIrpu"],
    "day": "numeric",
    "month": _0x3db708["lIrpu"]
  });
}
function formatLongDate(_0x463872) {
  const _0xfdc976 = { "iAimx": "numeric" };
  return _0x463872["toLocaleDateString"]("en-GB", {
    "weekday": "short",
    "day": _0xfdc976["iAimx"],
    "month": "short",
    "year": _0xfdc976["iAimx"]
  });
}
function formatDateLabel(_0x5b97b7) {
  return _0x5b97b7["toLocaleDateString"]("en-GB", {
    "day": "numeric",
    "month": "short",
    "year": "numeric"
  });
}
function todayAtMidnight() {
  const _0x10a20c = new Date();
  return new Date(_0x10a20c["getFullYear"](), _0x10a20c["getMonth"](), _0x10a20c["getDate"]());
}
let TODAY = todayAtMidnight();
const SHIFTS = [{"id":"A","color":"#2563eb"},{"id":"B","color":"#059669"},{"id":"C","color":"#9333ea"},{"id":"D","color":"#d97706"},{"id":"E","color":"#dc2626"}];



function meta(_0xd74c91) {
  const _0x3e08e0 = {
    "LbViS": "DAY",
    "OjdsL": "#854d0e",
    "MfqZj": "#fde047",
    "ixaas": "#3730a3",
    "IbRDj": function (_0x1e35c0, _0x263ed4) {
      return _0x1e35c0 === _0x263ed4;
    },
    "cwdvT": "OFF",
    "knbeV": "#86efac",
    "NqAMH": "BREAK",
    "ZJzFJ": "#9d174d",
    "zGKTE": "#f1f5f9"
  };
  return "D" === _0xd74c91 ? {
    "label": "Day Shift",
    "short": _0x3e08e0["LbViS"],
    "emoji": "\u2600️",
    "bg": "#fef9c3",
    "fg": _0x3e08e0["OjdsL"],
    "br": _0x3e08e0["MfqZj"]
  } : "N" === _0xd74c91 ? {
    "label": "Night Shift",
    "short": "NIGHT",
    "emoji": "\uD83C\uDF19",
    "bg": "#e0e7ff",
    "fg": _0x3e08e0["ixaas"],
    "br": "#a5b4fc"
  } : _0x3e08e0["IbRDj"]("O", _0xd74c91) ? {
    "label": "Days Off",
    "short": _0x3e08e0["cwdvT"],
    "emoji": "\uD83D\uDECC",
    "bg": "#dcfce7",
    "fg": "#166534",
    "br": _0x3e08e0["knbeV"]
  } : "X" === _0xd74c91 ? {
    "label": "Long Break",
    "short": _0x3e08e0["NqAMH"],
    "emoji": "\u2708️",
    "bg": "#fce7f3",
    "fg": _0x3e08e0["ZJzFJ"],
    "br": "#f9a8d4"
  } : {
    "label": "\u2014",
    "short": "\u2014",
    "emoji": "",
    "bg": _0x3e08e0["zGKTE"],
    "fg": "#64748b",
    "br": "#cbd5e1"
  };
}






function loadBreakLabelTrial() {
  return !0;
}


function buildMonthGrid(_0xd8cc2b, _0x5189b2) {
  const _0x317722 = {
      "WVYnV": function (_0x2bfa38, _0x19dfc6) {
        return _0x2bfa38 === _0x19dfc6;
      },
      "BicFH": function (_0x28d92c, _0x22fc35) {
        return _0x28d92c - _0x22fc35;
      },
      "mBfOL": function (_0x4399ee, _0x15ba1d) {
        return _0x4399ee <= _0x15ba1d;
      },
      "hWMYr": function (_0x4807b6, _0x21c227) {
        return _0x4807b6 * _0x21c227;
      }
    }, _0x357671 = new Date(_0xd8cc2b, _0x5189b2, 1), _0x319349 = new Date(_0xd8cc2b, _0x5189b2 + 1, 0), _0x3dfab3 = _0x317722["WVYnV"](0, _0x357671["getDay"]()) ? 6 : _0x317722["BicFH"](_0x357671["getDay"](), 1), _0x553336 = Array(_0x3dfab3)["fill"](null);
  for (let _0xcb0915 = 1; _0x317722["mBfOL"](_0xcb0915, _0x319349["getDate"]()); _0xcb0915++)
    _0x553336["push"](new Date(_0xd8cc2b, _0x5189b2, _0xcb0915));
  const _0x19d856 = _0x317722["hWMYr"](7, Math["ceil"](_0x553336["length"] / 7)) - _0x553336["length"];
  for (let _0x3a000a = 0; _0x3a000a < _0x19d856; _0x3a000a++)
    _0x553336["push"](null);
  return _0x553336;
}
function getDefaultFocusShift() {
  const _0x32524e = {
      "XrXZB": function (_0x14d7a0, _0x1359a0) {
        return _0x14d7a0 >= _0x1359a0;
      },
      "WzYpQ": function (_0x12fe12, _0x4836cd) {
        return _0x12fe12 < _0x4836cd;
      }
    }, _0x36f01c = new Date()["getHours"](), _0x5d4816 = _0x32524e["XrXZB"](_0x36f01c, 6) && _0x32524e["WzYpQ"](_0x36f01c, 18) ? "D" : "N", _0xbadd45 = SHIFTS["find"](_0x2384ef => cycleStatusForDate(_0x2384ef, TODAY) === _0x5d4816);
  return _0xbadd45 ? _0xbadd45["id"] : "E";
}
const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
  ], TABS = [
    "Today",
    "Calendar",
    "Summary",
    "Search",
    "Christmas & New Year"
  ], defaultFocusShift = "E";
let S = {
  "year": TODAY["getFullYear"](),
  "month": TODAY["getMonth"](),
  "focus": defaultFocusShift,
  "tab": "Today",
  "banner": !0,
  "searchDate": "",
  "breakLabelsTrial": loadBreakLabelTrial(),
  "viewOffset": 0
};
const set = _0x5ccb07 => {
  const _0x42d8c7 = {
    "nsLTK": function (_0x485891) {
      return _0x485891();
    }
  };
  S = Object["assign"]({}, S, _0x5ccb07), _0x42d8c7["nsLTK"](renderTrackerApp);
};
function flattenKids(_0x984d1a, _0x3c8923) {
  const _0x5a3c73 = _0x3c8923 || [];
  for (const _0x389ca7 of _0x984d1a)
    Array["isArray"](_0x389ca7) ? flattenKids(_0x389ca7, _0x5a3c73) : _0x5a3c73["push"](_0x389ca7);
  return _0x5a3c73;
}
function h(_0xdce02f, _0x529041) {
  const _0x1e6e48 = {
      "fzFNn": function (_0x1eb937, _0x504bda) {
        return _0x1eb937(_0x504bda);
      },
      "VUNbH": function (_0x3eb8ab, _0x4d2636) {
        return _0x3eb8ab === _0x4d2636;
      },
      "sLSKY": "class",
      "FKDQu": function (_0x352ffb, _0x3384af) {
        return _0x352ffb != _0x3384af;
      },
      "EfrBT": function (_0x4162a6, _0x159fc8) {
        return _0x4162a6 == _0x159fc8;
      }
    }, _0x1003e7 = _0x1e6e48["fzFNn"](flattenKids, Array["prototype"]["slice"]["call"](arguments, 2)), _0x185c1c = document["createElement"](_0xdce02f);
  for (const [_0x364fb4, _0x1358cf] of Object["entries"](_0x529041 || {}))
    "style" === _0x364fb4 && "object" == typeof _0x1358cf ? Object["assign"](_0x185c1c["style"], _0x1358cf) : _0x1e6e48["VUNbH"](_0x1e6e48["sLSKY"], _0x364fb4) ? _0x185c1c["className"] = _0x1358cf : _0x364fb4["startsWith"]("on") ? _0x185c1c["addEventListener"](_0x364fb4["slice"](2)["toLowerCase"](), _0x1358cf) : _0x185c1c["setAttribute"](_0x364fb4, _0x1358cf);
  for (const _0x1f1068 of _0x1003e7)
    _0x1e6e48["FKDQu"](null, _0x1f1068) && _0x185c1c["appendChild"](_0x1e6e48["EfrBT"]("string", typeof _0x1f1068) ? document["createTextNode"](_0x1f1068) : _0x1f1068);
  return _0x185c1c;
}
function buildShiftBadge(_0x4dea1c, _0x53efe1, _0x57deed, _0x1c43a3, _0x424feb = "") {
  const _0x704249 = {
      "CQuLF": function (_0x129457, _0x136831, _0x3ef4f0, _0x3f72ff) {
        return _0x129457(_0x136831, _0x3ef4f0, _0x3f72ff);
      },
      "tZMVl": "span",
      "ZasMs": "700",
      "apaFY": "7px",
      "ZlBYW": "mono",
      "olQWF": "1px 4px",
      "yMUvl": "rgba(255,255,255,.28)",
      "IqguF": "nowrap",
      "ypZsB": "div",
      "gQgNl": "flex",
      "xeQTo": function (_0x43a462, _0x4330c9) {
        return _0x43a462 + _0x4330c9;
      }
    }, _0x38fc34 = [
      _0x704249["CQuLF"](h, _0x704249["tZMVl"], {
        "class": "mono",
        "style": {
          "fontSize": "8px",
          "fontWeight": _0x704249["ZasMs"],
          "color": _0x57deed,
          "lineHeight": "1",
          "minWidth": _0x704249["apaFY"]
        }
      }, _0x53efe1),
      h("span", {
        "class": "mono",
        "style": {
          "fontSize": "8px",
          "color": _0x4dea1c["fg"],
          "lineHeight": "1"
        }
      }, _0x4dea1c["short"])
    ];
  return _0x424feb && _0x38fc34["push"](h("span", {
    "class": _0x704249["ZlBYW"],
    "style": {
      "fontSize": "6.5px",
      "fontWeight": "700",
      "letterSpacing": ".06em",
      "lineHeight": "1",
      "padding": _0x704249["olQWF"],
      "borderRadius": "999px",
      "background": _0x704249["yMUvl"],
      "border": "1px solid " + _0x4dea1c["br"] + "88",
      "color": _0x4dea1c["fg"],
      "whiteSpace": _0x704249["IqguF"]
    }
  }, _0x424feb)), h(_0x704249["ypZsB"], {
    "style": {
      "display": _0x704249["gQgNl"],
      "alignItems": "center",
      "gap": "2px",
      "padding": "1px 3px",
      "borderRadius": "3px",
      "background": _0x4dea1c["bg"],
      "border": "1px solid " + (_0x1c43a3 ? _0x57deed : _0x704249["xeQTo"](_0x4dea1c["br"], "66")),
      "boxShadow": _0x1c43a3 ? "0 0 5px " + _0x57deed + "44" : "none",
      "minHeight": "16px"
    }
  }, _0x38fc34);
}
function statusEmojiClassFor(_0x4a4ad6) {
  const _0x493662 = {
    "vWbDw": function (_0x64f9fe, _0x329a8b) {
      return _0x64f9fe === _0x329a8b;
    }
  };
  return "\u2600️" === _0x4a4ad6 ? "sun" : "\uD83C\uDF19" === _0x4a4ad6 ? "moon" : "\uD83D\uDECC" === _0x4a4ad6 ? "bed" : _0x493662["vWbDw"]("\u2708️", _0x4a4ad6) ? "plane" : "";
}
function buildMiniStatusEmoji(_0x8671d1, _0x33e4ec) {
  const _0x5594d0 = {
      "oDgFo": "large",
      "aXFYw": function (_0x1a7cee, _0x11782b, _0x390622, _0x36cc19) {
        return _0x1a7cee(_0x11782b, _0x390622, _0x36cc19);
      },
      "dQfsh": "span",
      "cGIhg": "20px",
      "RaqJG": function (_0x216e0f, _0x529dc6) {
        return _0x216e0f === _0x529dc6;
      },
      "KSWIc": "28px",
      "nFKUG": "center",
      "pNdKO": function (_0x5d5035, _0x1f3839) {
        return _0x5d5035 === _0x1f3839;
      },
      "NbpML": "mini-plane-smoke",
      "TbyEP": function (_0x313798, _0x495aeb, _0x55d24a) {
        return _0x313798(_0x495aeb, _0x55d24a);
      },
      "kiRvZ": function (_0x3e26d0, _0x5807c2, _0x257ab7) {
        return _0x3e26d0(_0x5807c2, _0x257ab7);
      },
      "RvKAw": function (_0x3abc7a, _0x2690c1, _0x489c69) {
        return _0x3abc7a(_0x2690c1, _0x489c69);
      },
      "RrCJM": "mini-emoji"
    }, _0x57e890 = _0x33e4ec || {}, _0x43e143 = statusEmojiClassFor(_0x8671d1), _0x1f4aee = _0x5594d0["oDgFo"] === _0x57e890["size"] ? " large" : "";
  if (!_0x43e143)
    return _0x5594d0["aXFYw"](h, _0x5594d0["dQfsh"], {
      "style": {
        "fontSize": _0x5594d0["oDgFo"] === _0x57e890["size"] ? "28px" : _0x5594d0["cGIhg"],
        "lineHeight": "1",
        "display": "inline-block",
        "width": _0x5594d0["RaqJG"]("large", _0x57e890["size"]) ? "40px" : _0x5594d0["KSWIc"],
        "textAlign": _0x5594d0["nFKUG"]
      }
    }, _0x8671d1);
  const _0x565155 = h("span", { "class": "mini-emoji-wrap " + _0x43e143 + _0x1f4aee });
  return _0x5594d0["pNdKO"]("plane", _0x43e143) && (_0x565155["appendChild"](h("span", { "class": _0x5594d0["NbpML"] })), _0x565155["appendChild"](_0x5594d0["TbyEP"](h, "span", { "class": "mini-plane-smoke" })), _0x565155["appendChild"](_0x5594d0["kiRvZ"](h, "span", { "class": _0x5594d0["NbpML"] })), _0x565155["appendChild"](_0x5594d0["RvKAw"](h, _0x5594d0["dQfsh"], { "class": "mini-plane-smoke" }))), _0x565155["appendChild"](h("span", { "class": _0x5594d0["RrCJM"] }, _0x8671d1)), _0x565155;
}
function renderTodayView(_0x4f897c) {
  const _0x240dcb = {
      "uTKCw": "center",
      "ZVCQy": "10px",
      "UEhjT": "8px 0",
      "pCItz": function (_0x1c7905, _0x41b460) {
        return _0x1c7905 + _0x41b460;
      },
      "gylow": "700",
      "RFjRl": function (_0x1f44f4, _0x561910, _0x3190ce, _0x147123) {
        return _0x1f44f4(_0x561910, _0x3190ce, _0x147123);
      },
      "zRyuw": "13px",
      "YwwXU": "div",
      "XCXxv": "var(--text3)",
      "NyXcH": function (_0x40d935, _0x4d13f8) {
        return _0x40d935(_0x4d13f8);
      },
      "kBcZv": function (_0x15288b, _0x4a8c25, _0x253720) {
        return _0x15288b(_0x4a8c25, _0x253720);
      },
      "agZba": function (_0x579f74, _0x39ab14) {
        return _0x579f74 === _0x39ab14;
      },
      "aBYYZ": function (_0xf9c80, _0xcce9dc, _0x578699) {
        return _0xf9c80(_0xcce9dc, _0x578699);
      },
      "jgoFQ": "flex",
      "qIlsH": "var(--text)",
      "XRcol": function (_0x32fc81, _0x2a57a4, _0xcccf4, _0x3c3eda) {
        return _0x32fc81(_0x2a57a4, _0xcccf4, _0x3c3eda);
      },
      "QQEWG": "\u21A9 Back to Today",
      "qTIOL": "6px 14px",
      "LDcSC": function (_0x29b6c6, _0x1d4d28, _0x41b771) {
        return _0x29b6c6(_0x1d4d28, _0x41b771);
      },
      "VWmEJ": "28px 20px",
      "NxFFw": "12px",
      "qWnGe": "relative",
      "SZgmj": "-30px",
      "IbiPF": function (_0x37fd69, _0x550739) {
        return _0x37fd69(_0x550739);
      },
      "EePdc": "plane",
      "mARvG": function (_0x2ba046, _0x120e6c, _0x44fff0) {
        return _0x2ba046(_0x120e6c, _0x44fff0);
      },
      "LoPnS": "span",
      "aeymG": "plane-smoke",
      "ChxwS": "24px",
      "xfSsd": function (_0xc97705, _0x48c13e, _0x600d28, _0x30a5ef) {
        return _0xc97705(_0x48c13e, _0x600d28, _0x30a5ef);
      },
      "YCNTh": "11px",
      "ihNXp": "18px",
      "gKAQz": function (_0x12cb14, _0x4a0376, _0x5a8c23, _0x52395f) {
        return _0x12cb14(_0x4a0376, _0x5a8c23, _0x52395f);
      },
      "DnkTK": "uppercase",
      "dFWml": function (_0x19130b, _0x5a423b, _0xed0ad3) {
        return _0x19130b(_0x5a423b, _0xed0ad3);
      },
      "EibsZ": "inline-flex",
      "oczHA": "var(--bg2)",
      "ultTY": "1px solid var(--border)",
      "aibqY": "0 2px 8px var(--shadow)",
      "lEmuI": "left",
      "wtPdR": "600",
      "tIrBM": function (_0x9b61d8, _0x553c54, _0xcdbf32, _0x2b02a1) {
        return _0x9b61d8(_0x553c54, _0xcdbf32, _0x2b02a1);
      },
      "bAqmC": "mono",
      "JwEgt": function (_0xb0a467, _0x235b15, _0x2f296c) {
        return _0xb0a467(_0x235b15, _0x2f296c);
      },
      "tTRMX": "true",
      "oJyZj": "large",
      "sXxGl": function (_0x31b0ec, _0x29d899, _0x13bf7b, _0x293c22) {
        return _0x31b0ec(_0x29d899, _0x13bf7b, _0x293c22);
      },
      "ZoIBu": "Enjoy the time off",
      "RVHRy": "15px",
      "ArNKd": function (_0x9f228e, _0x247df6, _0x128f21, _0x3a8172) {
        return _0x9f228e(_0x247df6, _0x128f21, _0x3a8172);
      },
      "fiJTi": "suite-divider"
    }, _0x52151a = S["viewOffset"], _0xfd1ed9 = _0x240dcb["kBcZv"](addDays, TODAY, _0x52151a), _0x142ebb = _0x240dcb["agZba"](0, _0x52151a), _0x165a0d = _0x240dcb["NyXcH"](meta, _0x240dcb["kBcZv"](status, _0x4f897c, _0xfd1ed9)), _0x22f135 = getNextStatusChange(_0x4f897c, _0xfd1ed9), _0x448e08 = meta(_0x22f135["status"]), _0x2ab664 = _0x240dcb["aBYYZ"](getDaysUntilLongBreak, _0x4f897c, _0xfd1ed9), _0x535baa = h("div", { "class": "page" }), _0x55a575 = _0x240dcb["aBYYZ"](h, "div", {
      "style": {
        "display": _0x240dcb["jgoFQ"],
        "alignItems": "center",
        "justifyContent": "space-between",
        "marginBottom": "12px",
        "gap": "8px"
      }
    });
  _0x55a575["appendChild"](h("button", {
    "class": "nav-btn",
    "style": { "padding": "6px 14px" },
    "onClick": () => set({ "viewOffset": _0x52151a - 1 })
  }, "\u2039")), _0x55a575["appendChild"](h("div", {
    "style": {
      "flex": "1",
      "textAlign": _0x240dcb["uTKCw"]
    }
  }, h("div", {
    "style": {
      "fontWeight": "700",
      "fontSize": "15px",
      "color": _0x142ebb ? _0x4f897c["color"] : _0x240dcb["qIlsH"]
    }
  }, _0x142ebb ? "Today" : formatShortDate(_0xfd1ed9)), _0x142ebb ? null : renderBackToTodayButton(() => set({ "viewOffset": 0 }), { style: { marginTop: "4px" } }))), _0x55a575["appendChild"](h("button", {
    "class": "nav-btn",
    "style": { "padding": _0x240dcb["qTIOL"] },
    "onClick": () => set({ "viewOffset": _0x52151a + 1 })
  }, "\u203A")), _0x535baa["appendChild"](_0x55a575);
  const _0x474613 = _0x240dcb["LDcSC"](h, "div", {
    "class": "card",
    "style": {
      "background": "linear-gradient(180deg, " + _0x4f897c["color"] + "18, var(--bg2))",
      "border": "1px solid " + _0x4f897c["color"] + "2e",
      "textAlign": "center",
      "padding": _0x240dcb["VWmEJ"],
      "marginBottom": _0x240dcb["NxFFw"],
      "position": _0x240dcb["qWnGe"],
      "overflow": "hidden",
      "animation": "none"
    }
  });
  _0x474613["appendChild"](h("div", {
    "style": {
      "position": "absolute",
      "top": "-30px",
      "right": _0x240dcb["SZgmj"],
      "width": "120px",
      "height": "120px",
      "borderRadius": "50%",
      "background": "radial-gradient(circle, " + _0x4f897c["color"] + "12 0%, transparent 72%)",
      "pointerEvents": "none"
    }
  }));
  const _0x2ecd02 = _0x240dcb["IbiPF"](statusEmojiClassFor, _0x165a0d["emoji"]), _0x1f1898 = h(_0x240dcb["YwwXU"], { "class": "hero-emoji-wrap " + _0x2ecd02 });
  if (_0x240dcb["EePdc"] === _0x2ecd02 && (_0x1f1898["appendChild"](_0x240dcb["mARvG"](h, _0x240dcb["LoPnS"], { "class": _0x240dcb["aeymG"] })), _0x1f1898["appendChild"](_0x240dcb["LDcSC"](h, "span", { "class": "plane-smoke" })), _0x1f1898["appendChild"](h(_0x240dcb["LoPnS"], { "class": "plane-smoke" })), _0x1f1898["appendChild"](_0x240dcb["mARvG"](h, "span", { "class": _0x240dcb["aeymG"] }))), _0x1f1898["appendChild"](h("div", {
      "class": "hero-emoji",
      "style": { "animation": "splashPop 0.4s cubic-bezier(0.34,1.56,0.64,1) both" }
    }, _0x165a0d["emoji"])), _0x474613["appendChild"](_0x1f1898), _0x474613["appendChild"](h(_0x240dcb["YwwXU"], {
      "style": {
        "fontSize": _0x240dcb["ChxwS"],
        "fontWeight": "700",
        "color": _0x240dcb["qIlsH"],
        "letterSpacing": "-0.02em",
        "marginBottom": "4px"
      }
    }, _0x165a0d["label"])), _0x474613["appendChild"](_0x240dcb["xfSsd"](h, "div", {
      "class": "mono",
      "style": {
        "fontSize": _0x240dcb["YCNTh"],
        "color": _0x240dcb["XCXxv"],
        "marginBottom": _0x240dcb["ihNXp"]
      }
    }, _0x240dcb["kBcZv"](describeCyclePosition, _0x4f897c, _0xfd1ed9))), _0x474613["appendChild"](_0x240dcb["gKAQz"](h, "div", {
      "class": "mono",
      "style": {
        "fontSize": "10px",
        "fontWeight": _0x240dcb["gylow"],
        "letterSpacing": ".08em",
        "textTransform": _0x240dcb["DnkTK"],
        "color": _0x4f897c["color"],
        "marginBottom": _0x240dcb["ihNXp"]
      }
    }, _0x240dcb["dFWml"](formatCycleCompletion, _0x4f897c, _0xfd1ed9))), _0x474613["appendChild"](h("div", {
      "style": {
        "display": _0x240dcb["EibsZ"],
        "alignItems": "center",
        "gap": _0x240dcb["ZVCQy"],
        "padding": "10px 18px",
        "borderRadius": "12px",
        "background": _0x240dcb["oczHA"],
        "border": _0x240dcb["ultTY"],
        "boxShadow": _0x240dcb["aibqY"]
      }
    }, _0x240dcb["RFjRl"](h, _0x240dcb["LoPnS"], { "style": { "fontSize": "16px" } }, _0x448e08["emoji"]), h("div", { "style": { "textAlign": _0x240dcb["lEmuI"] } }, h("div", {
      "style": {
        "fontSize": _0x240dcb["NxFFw"],
        "fontWeight": _0x240dcb["wtPdR"],
        "color": "var(--text)"
      }
    }, _0x448e08["label"]), _0x240dcb["tIrBM"](h, "div", {
      "class": _0x240dcb["bAqmC"],
      "style": {
        "fontSize": _0x240dcb["ZVCQy"],
        "color": _0x240dcb["XCXxv"]
      }
    }, _0x240dcb["NyXcH"](formatLongDate, _0x22f135["date"]) + " \xB7 in " + _0x22f135["days"] + "d")))), _0x535baa["appendChild"](_0x474613), _0x535baa["appendChild"](_0x240dcb["JwEgt"](h, _0x240dcb["YwwXU"], {
      "class": "suite-divider",
      "aria-hidden": _0x240dcb["tTRMX"]
    })), _0x142ebb) {
    const _0x7e50b = h("div", {
      "class": "card",
      "style": {
        "display": "flex",
        "alignItems": "center",
        "gap": "14px"
      }
    });
    _0x7e50b["appendChild"](buildMiniStatusEmoji(0 === _0x2ab664 ? "\uD83D\uDECC" : "\u2708️", { "size": _0x240dcb["oJyZj"] })), _0x7e50b["appendChild"](_0x240dcb["RFjRl"](h, "div", {}, 0 === _0x2ab664 ? [
      _0x240dcb["sXxGl"](h, "div", {
        "style": {
          "fontWeight": _0x240dcb["gylow"],
          "fontSize": "15px",
          "color": _0x240dcb["qIlsH"]
        }
      }, "On Long Break!"),
      h(_0x240dcb["YwwXU"], {
        "class": "mono",
        "style": {
          "fontSize": "11px",
          "color": "var(--text3)",
          "marginTop": "2px"
        }
      }, _0x240dcb["ZoIBu"])
    ] : [
      h(_0x240dcb["YwwXU"], {
        "style": {
          "fontWeight": _0x240dcb["gylow"],
          "fontSize": _0x240dcb["RVHRy"],
          "color": "var(--text)"
        }
      }, "Break in " + _0x2ab664 + " day" + (1 !== _0x2ab664 ? "s" : "")),
      _0x240dcb["ArNKd"](h, "div", {
        "class": _0x240dcb["bAqmC"],
        "style": {
          "fontSize": "11px",
          "color": _0x240dcb["XCXxv"],
          "marginTop": "2px"
        }
      }, "Starts " + formatLongDate(addDays(TODAY, _0x2ab664)))
    ])), _0x535baa["appendChild"](_0x7e50b), _0x535baa["appendChild"](h(_0x240dcb["YwwXU"], {
      "class": _0x240dcb["fiJTi"],
      "aria-hidden": _0x240dcb["tTRMX"]
    }));
  }
  const _0x2f6ea7 = h("div", { "class": "card" });
  return _0x2f6ea7["appendChild"](h(_0x240dcb["YwwXU"], {
    "style": {
      "fontWeight": _0x240dcb["wtPdR"],
      "fontSize": _0x240dcb["zRyuw"],
      "color": "var(--text)",
      "marginBottom": "10px"
    }
  }, _0x142ebb ? "All Shifts Today" : "All Shifts \u2014 " + formatShortDate(_0xfd1ed9))), SHIFTS["forEach"]((_0x3e724a, _0x4f199c) => {
    const _0x7c1939 = meta(status(_0x3e724a, _0xfd1ed9)), _0x16d0ad = h("div", {
        "style": {
          "display": "flex",
          "alignItems": _0x240dcb["uTKCw"],
          "gap": _0x240dcb["ZVCQy"],
          "padding": _0x240dcb["UEhjT"],
          "borderBottom": _0x4f199c < SHIFTS["length"] - 1 ? "1px solid var(--border2)" : "none",
          "animation": "pageIn 0.3s ease both",
          "animationDelay": 0.05 * _0x4f199c + "s"
        }
      });
    _0x16d0ad["appendChild"](h("div", {
      "style": {
        "width": "28px",
        "height": "28px",
        "borderRadius": "8px",
        "background": _0x240dcb["pCItz"](_0x3e724a["color"], "18"),
        "border": "2px solid " + _0x3e724a["color"],
        "display": "flex",
        "alignItems": _0x240dcb["uTKCw"],
        "justifyContent": "center",
        "fontWeight": _0x240dcb["gylow"],
        "fontSize": "14px",
        "color": _0x3e724a["color"]
      }
    }, _0x3e724a["id"])), _0x16d0ad["appendChild"](h("div", { "style": { "flex": "1" } }, _0x240dcb["RFjRl"](h, "div", {
      "style": {
        "fontSize": _0x240dcb["zRyuw"],
        "fontWeight": "600",
        "color": "var(--text)"
      }
    }, _0x7c1939["label"]), _0x240dcb["RFjRl"](h, _0x240dcb["YwwXU"], {
      "class": "mono",
      "style": {
        "fontSize": _0x240dcb["ZVCQy"],
        "color": _0x240dcb["XCXxv"],
        "marginTop": "1px"
      }
    }, describeCyclePosition(_0x3e724a, _0xfd1ed9)))), _0x16d0ad["appendChild"](_0x240dcb["NyXcH"](buildMiniStatusEmoji, _0x7c1939["emoji"])), _0x2f6ea7["appendChild"](_0x16d0ad);
  }), _0x535baa["appendChild"](_0x2f6ea7), _0x535baa;
}
function renderShiftSummaryCard(_0x34652c, _0x4edaf7 = TODAY) {
  const _0x5c8a5e = {
      "IaISP": function (_0x433123, _0x512599, _0x54b8b9) {
        return _0x433123(_0x512599, _0x54b8b9);
      },
      "EwKsa": "card",
      "DXaOq": "1px solid var(--border2)",
      "CJyyR": "0 8px 20px rgba(15,23,42,.05)",
      "WbpKd": "div",
      "NOeuF": "center",
      "HSQye": function (_0x1447c5, _0x25d4fc, _0x596fee, _0x12e4c0) {
        return _0x1447c5(_0x25d4fc, _0x596fee, _0x12e4c0);
      },
      "jeWaK": "var(--text3)",
      "bhwVL": "3px",
      "qMgWt": "10px",
      "jpgTk": function (_0x153f70, _0x4aea30, _0x13d5ba) {
        return _0x153f70(_0x4aea30, _0x13d5ba);
      },
      "liBmo": function (_0x118987, _0x166a52, _0x3c6a01, _0x4d3248) {
        return _0x118987(_0x166a52, _0x3c6a01, _0x4d3248);
      },
      "URytt": "700",
      "bpAtM": ".08em",
      "QfyYj": "uppercase",
      "kLuMb": "right",
      "nfLMz": "Next change",
      "sMPGZ": "600",
      "fMOZf": "2px",
      "Rcvzr": "13px",
      "UnTMB": "span",
      "fnnWJ": "12px",
      "xtvYS": function (_0x264332, _0x467503, _0x4d840e, _0x25eb5b) {
        return _0x264332(_0x467503, _0x4d840e, _0x25eb5b);
      },
      "UvoJq": "strong",
      "ALhFT": function (_0x50d913, _0x5a1488) {
        return _0x50d913(_0x5a1488);
      },
      "PvJcn": "8px",
      "tzCjF": "\u2708️ Currently on long break!"
    }, _0x46b22d = meta(_0x5c8a5e["IaISP"](status, _0x34652c, _0x4edaf7)), _0x418a99 = getNextStatusChange(_0x34652c, _0x4edaf7), _0x24c683 = meta(_0x418a99["status"]), _0x1b9139 = getDaysUntilLongBreak(_0x34652c, _0x4edaf7), _0x540e02 = formatCycleCompletion(_0x34652c, _0x4edaf7);
  return h("div", {
    "class": _0x5c8a5e["EwKsa"],
    "style": {
      "border": _0x5c8a5e["DXaOq"],
      "boxShadow": _0x5c8a5e["CJyyR"],
      "padding": "12px 14px",
      "marginBottom": "12px",
      "animation": "none"
    }
  }, h(_0x5c8a5e["WbpKd"], {
    "style": {
      "display": "flex",
      "gap": "10px",
      "flexWrap": "wrap",
      "alignItems": _0x5c8a5e["NOeuF"]
    }
  }, h("div", {
    "style": {
      "flex": "1",
      "minWidth": "120px"
    }
  }, _0x5c8a5e["HSQye"](h, _0x5c8a5e["WbpKd"], {
    "class": "mono",
    "style": {
      "fontSize": "9px",
      "color": _0x5c8a5e["jeWaK"],
      "textTransform": "uppercase",
      "letterSpacing": "0.1em",
      "marginBottom": _0x5c8a5e["bhwVL"]
    }
  }, _0x34652c["id"] + " Shift \xB7 " + formatShortDate(_0x4edaf7)), _0x5c8a5e["HSQye"](h, _0x5c8a5e["WbpKd"], {
    "style": {
      "fontSize": "18px",
      "fontWeight": "700",
      "color": "var(--text)"
    }
  }, _0x46b22d["emoji"] + " " + _0x46b22d["label"]), h("div", {
    "class": "mono",
    "style": {
      "fontSize": _0x5c8a5e["qMgWt"],
      "color": "var(--text2)",
      "marginTop": "2px"
    }
  }, _0x5c8a5e["jpgTk"](describeCyclePosition, _0x34652c, _0x4edaf7)), _0x5c8a5e["liBmo"](h, "div", {
    "class": "mono",
    "style": {
      "fontSize": _0x5c8a5e["qMgWt"],
      "fontWeight": _0x5c8a5e["URytt"],
      "letterSpacing": _0x5c8a5e["bpAtM"],
      "textTransform": _0x5c8a5e["QfyYj"],
      "color": _0x34652c["color"],
      "marginTop": "6px"
    }
  }, _0x540e02)), h("div", {
    "style": {
      "textAlign": _0x5c8a5e["kLuMb"],
      "minWidth": "110px"
    }
  }, _0x5c8a5e["liBmo"](h, _0x5c8a5e["WbpKd"], {
    "class": "mono",
    "style": {
      "fontSize": "9px",
      "color": "var(--text3)",
      "textTransform": _0x5c8a5e["QfyYj"],
      "letterSpacing": "0.1em",
      "marginBottom": "3px"
    }
  }, _0x5c8a5e["nfLMz"]), h(_0x5c8a5e["WbpKd"], {
    "style": {
      "fontSize": "14px",
      "fontWeight": _0x5c8a5e["sMPGZ"],
      "color": "var(--text2)"
    }
  }, _0x24c683["emoji"] + " " + _0x24c683["label"]), _0x5c8a5e["liBmo"](h, "div", {
    "class": "mono",
    "style": {
      "fontSize": _0x5c8a5e["qMgWt"],
      "color": "var(--text2)",
      "marginTop": _0x5c8a5e["fMOZf"]
    }
  }, formatLongDate(_0x418a99["date"]) + " \xB7 " + _0x418a99["days"] + "d"))), _0x1b9139 > 0 ? h(_0x5c8a5e["WbpKd"], {
    "style": {
      "marginTop": "8px",
      "paddingTop": "8px",
      "borderTop": _0x5c8a5e["DXaOq"],
      "display": "flex",
      "alignItems": "center",
      "gap": "6px"
    }
  }, h("span", { "style": { "fontSize": _0x5c8a5e["Rcvzr"] } }, "\u2708️"), h(_0x5c8a5e["UnTMB"], {
    "style": {
      "fontSize": _0x5c8a5e["fnnWJ"],
      "color": "var(--text2)"
    }
  }, "Next break in ", _0x5c8a5e["xtvYS"](h, _0x5c8a5e["UvoJq"], {}, _0x1b9139 + "d"), " \xB7 " + _0x5c8a5e["ALhFT"](formatLongDate, addDays(TODAY, _0x1b9139)))) : h("div", {
    "style": {
      "marginTop": _0x5c8a5e["PvJcn"],
      "paddingTop": _0x5c8a5e["PvJcn"],
      "borderTop": "1px solid var(--border2)"
    }
  }, _0x5c8a5e["xtvYS"](h, _0x5c8a5e["UnTMB"], {
    "style": {
      "fontSize": _0x5c8a5e["fnnWJ"],
      "color": "var(--text2)",
      "fontWeight": "600"
    }
  }, _0x5c8a5e["tzCjF"])));
}
function renderCalendarView() {
  const _0x4776de = {
      "jfmMN": "58px",
      "QXhCL": "div",
      "qnLXE": function (_0x41470a, _0x356e82) {
        return _0x41470a + _0x356e82;
      },
      "MBAul": "3px 2px 4px",
      "SgKtV": "100%",
      "OvQpX": "pointer",
      "OSfMa": function (_0x2fb022, _0x50564d, _0x2e8f2c, _0x927340) {
        return _0x2fb022(_0x50564d, _0x2e8f2c, _0x927340);
      },
      "cOXEY": "mono",
      "jpsQF": "700",
      "JonNr": function (_0x4186da, _0x24c993, _0x5f1e06) {
        return _0x4186da(_0x24c993, _0x5f1e06);
      },
      "oalzS": "2px",
      "bOKOn": function (_0x8cfe9, _0x369ac7, _0x57c383, _0x3c238a, _0x2fe44f, _0x2662ea) {
        return _0x8cfe9(_0x369ac7, _0x57c383, _0x3c238a, _0x2fe44f, _0x2662ea);
      },
      "xToZh": function (_0x2dc771, _0x3ed9dd) {
        return _0x2dc771(_0x3ed9dd);
      },
      "fGstQ": function (_0x130bfd, _0x423308) {
        return _0x130bfd === _0x423308;
      },
      "ySMmC": "card",
      "gvLvF": "12px 10px",
      "vYGIl": "space-between",
      "HQnmS": "center",
      "wJkti": "12px",
      "buJVp": function (_0xcdac25, _0x525c1d, _0x1908c2, _0x4a99dc) {
        return _0xcdac25(_0x525c1d, _0x1908c2, _0x4a99dc);
      },
      "AjNpg": "8px",
      "kDaLq": "span",
      "BiyrO": "var(--text)",
      "ORKLI": function (_0x16c648, _0x5c1dc6, _0x3da95a, _0x19a7d6) {
        return _0x16c648(_0x5c1dc6, _0x3da95a, _0x19a7d6);
      },
      "QSiKs": "5px",
      "YAcWt": "9px",
      "dGfZz": "2px 0",
      "tUhZH": "repeat(7,minmax(0,1fr))",
      "PYFJV": "stretch",
      "tuhep": "flex",
      "jCzqp": "Day",
      "JrMoU": "Break",
      "YLnKE": function (_0x1ae86e, _0x3b6132, _0xee8cfb, _0x3ef25c, _0x27ff04) {
        return _0x1ae86e(_0x3b6132, _0xee8cfb, _0x3ef25c, _0x27ff04);
      },
      "zKirg": "10px",
      "vdzMs": "3px"
    }, {
      year: _0x2c82c9,
      month: _0x572dfc,
      focus: _0x470c02
    } = S, _0x4a6131 = SHIFTS["find"](_0x131d19 => _0x131d19["id"] === _0x470c02), _0x25694d = buildMonthGrid(_0x2c82c9, _0x572dfc), _0x4e92a7 = _0x2c82c9 === TODAY["getFullYear"]() && _0x4776de["fGstQ"](_0x572dfc, TODAY["getMonth"]()), _0x5e47d4 = h("div", { "class": "page" }), _0x5eb2b6 = h("div", {
      "class": _0x4776de["ySMmC"],
      "style": { "padding": _0x4776de["gvLvF"] }
    });
  _0x5eb2b6["appendChild"](h(_0x4776de["QXhCL"], {
    "style": {
      "display": "flex",
      "justifyContent": _0x4776de["vYGIl"],
      "alignItems": _0x4776de["HQnmS"],
      "marginBottom": _0x4776de["wJkti"]
    }
  }, _0x4776de["buJVp"](h, "button", {
    "class": "nav-btn",
    "onClick": () => set(0 === _0x572dfc ? {
      "year": _0x2c82c9 - 1,
      "month": 11
    } : { "month": _0x572dfc - 1 })
  }, "\u2039"), h("div", {
    "style": {
      "display": "flex",
      "alignItems": _0x4776de["HQnmS"],
      "gap": _0x4776de["AjNpg"]
    }
  }, h(_0x4776de["kDaLq"], {
    "style": {
      "fontWeight": _0x4776de["jpsQF"],
      "fontSize": "15px",
      "color": _0x4776de["BiyrO"]
    }
  }, MONTHS[_0x572dfc] + " " + _0x2c82c9), _0x4e92a7 ? null : h("button", {
    "class": "today-btn",
    "onClick": () => set({
      "year": TODAY["getFullYear"](),
      "month": TODAY["getMonth"]()
    })
  }, "Today")), _0x4776de["ORKLI"](h, "button", {
    "class": "nav-btn",
    "onClick": () => set(11 === _0x572dfc ? {
      "year": _0x2c82c9 + 1,
      "month": 0
    } : { "month": _0x572dfc + 1 })
  }, "\u203A")));
  const _0x46cfa4 = h("div", {
    "style": {
      "display": "grid",
      "gridTemplateColumns": "repeat(7,minmax(0,1fr))",
      "gap": "2px",
      "marginBottom": _0x4776de["QSiKs"]
    }
  });
  for (const _0xfc8b52 of [
      "Mo",
      "Tu",
      "We",
      "Th",
      "Fr",
      "Sa",
      "Su"
    ])
    _0x46cfa4["appendChild"](h("div", {
      "class": "mono",
      "style": {
        "textAlign": "center",
        "fontSize": _0x4776de["YAcWt"],
        "color": "var(--text3)",
        "padding": _0x4776de["dGfZz"]
      }
    }, _0xfc8b52));
  _0x5eb2b6["appendChild"](_0x46cfa4);
  const _0x14094e = _0x4776de["JonNr"](h, "div", {
    "style": {
      "display": "grid",
      "gridTemplateColumns": _0x4776de["tUhZH"],
      "gap": "2px",
      "gridAutoRows": "minmax(58px,auto)",
      "alignItems": _0x4776de["PYFJV"]
    }
  });
  _0x25694d["forEach"](_0x24d700 => {
    if (!_0x24d700)
      return void _0x14094e["appendChild"](h("div", { "style": { "minHeight": _0x4776de["jfmMN"] } }));
    const _0x3ed838 = 0 === daysBetween(TODAY, _0x24d700), _0x481f2d = meta(status(_0x4a6131, _0x24d700)), _0x410053 = h(_0x4776de["QXhCL"], {
        "style": {
          "borderRadius": "7px",
          "background": _0x3ed838 ? _0x4a6131["color"] + "18" : _0x4776de["qnLXE"](_0x481f2d["bg"], "bb"),
          "border": "1px solid " + (_0x3ed838 ? _0x4a6131["color"] : _0x481f2d["br"] + "88"),
          "padding": _0x4776de["MBAul"],
          "minHeight": "58px",
          "height": _0x4776de["SgKtV"],
          "position": "relative",
          "cursor": _0x4776de["OvQpX"],
          "transition": "transform .12s, box-shadow .12s, border-color .12s",
          "display": "flex",
          "flexDirection": "column"
        },
        "title": formatLongDate(_0x24d700),
        "onClick": () => set({
          "tab": "Today",
          "viewOffset": daysBetween(TODAY, _0x24d700)
        })
      });
    _0x410053["onmouseenter"] = function () {
      this["style"]["transform"] = "translateY(-1px)", this["style"]["boxShadow"] = "0 4px 12px rgba(0,0,0,.08)";
    }, _0x410053["onmouseleave"] = function () {
      this["style"]["transform"] = "none", this["style"]["boxShadow"] = "none";
    }, _0x410053["appendChild"](_0x4776de["OSfMa"](h, "div", {
      "class": _0x4776de["cOXEY"],
      "style": {
        "textAlign": "center",
        "fontSize": "10px",
        "fontWeight": _0x3ed838 ? _0x4776de["jpsQF"] : "500",
        "color": _0x3ed838 ? _0x4a6131["color"] : "var(--calendar-day-text,var(--text2))",
        "marginBottom": "2px"
      }
    }, String(_0x24d700["getDate"]())));
    const _0x217a61 = _0x4776de["JonNr"](h, "div", {
      "style": {
        "display": "flex",
        "flexDirection": "column",
        "gap": _0x4776de["oalzS"],
        "padding": "0 1px",
        "flex": "1"
      }
    });
    for (const _0x48dfb0 of SHIFTS) {
      const _0x9a3e64 = _0x4776de["JonNr"](status, _0x48dfb0, _0x24d700);
      _0x217a61["appendChild"](_0x4776de["bOKOn"](buildShiftBadge, _0x4776de["xToZh"](meta, _0x9a3e64), _0x48dfb0["id"], _0x48dfb0["color"], _0x48dfb0["id"] === _0x470c02, ""));
    }
    _0x410053["appendChild"](_0x217a61), _0x14094e["appendChild"](_0x410053);
  }), _0x5eb2b6["appendChild"](_0x14094e);
  const _0xebc0eb = h("div", {
    "style": {
      "display": _0x4776de["tuhep"],
      "gap": "8px",
      "marginTop": "12px",
      "justifyContent": _0x4776de["HQnmS"],
      "flexWrap": "wrap"
    }
  });
  for (const [_0x483b36, _0x417ec6] of [
      [
        "D",
        _0x4776de["jCzqp"]
      ],
      [
        "N",
        "Night"
      ],
      [
        "O",
        "Off"
      ],
      [
        "X",
        _0x4776de["JrMoU"]
      ]
    ]) {
    const _0x1ba0fb = meta(_0x483b36);
    _0xebc0eb["appendChild"](_0x4776de["YLnKE"](h, _0x4776de["QXhCL"], {
      "style": {
        "display": "flex",
        "alignItems": _0x4776de["HQnmS"],
        "gap": "4px"
      }
    }, h("div", {
      "style": {
        "width": _0x4776de["zKirg"],
        "height": "10px",
        "borderRadius": _0x4776de["vdzMs"],
        "background": _0x1ba0fb["bg"],
        "border": "1px solid " + _0x1ba0fb["br"]
      }
    }), h(_0x4776de["kDaLq"], {
      "class": "mono",
      "style": {
        "fontSize": _0x4776de["YAcWt"],
        "color": "var(--text2)"
      }
    }, _0x417ec6)));
  }
  return _0x5eb2b6["appendChild"](_0xebc0eb), _0x5e47d4["appendChild"](_0x5eb2b6), _0x5e47d4;
}
function renderSummaryView() {
  const _0x5f03d3 = {
      "bMLMI": "translateY(-1px)",
      "kqmpO": "0 4px 12px rgba(0,0,0,.08)",
      "jNYMs": "div",
      "MyCpN": function (_0x47350e, _0x4cee8d, _0x2996e0, _0x2ddfb2) {
        return _0x47350e(_0x4cee8d, _0x2996e0, _0x2ddfb2);
      },
      "IZgKB": "var(--text)",
      "McVis": "4px",
      "OHzod": function (_0x33e0fd, _0xe873d2) {
        return _0x33e0fd < _0xe873d2;
      },
      "dbAtW": function (_0x3a2348, _0x266fd5, _0x3fbe35) {
        return _0x3a2348(_0x266fd5, _0x3fbe35);
      },
      "NdDpc": "10px",
      "PAfcE": function (_0x4a1643, _0x2929c3) {
        return _0x4a1643 + _0x2929c3;
      },
      "VbYPR": "var(--bg4)",
      "KVJPG": "transform .12s, box-shadow .12s, border-color .12s",
      "CHVlG": function (_0x872feb, _0xd56d49) {
        return _0x872feb * _0xd56d49;
      },
      "lTiFh": "mono",
      "NJkTW": "var(--text2)",
      "pVhZO": "78px",
      "WwjbL": function (_0x3e6792, _0x516077, _0x15bd07, _0x3cddd7) {
        return _0x3e6792(_0x516077, _0x15bd07, _0x3cddd7);
      },
      "fQkJm": "TODAY",
      "UHBql": function (_0x9b9755, _0x358f7c, _0x11698f, _0x1788b1) {
        return _0x9b9755(_0x358f7c, _0x11698f, _0x1788b1);
      },
      "Ypmvg": "card"
    }, _0x169836 = SHIFTS["find"](_0x16d3ad => _0x16d3ad["id"] === S["focus"]), _0x3f1986 = h(_0x5f03d3["jNYMs"], { "class": "page" });
  _0x3f1986["appendChild"](_0x5f03d3["MyCpN"](h, "div", {
    "style": {
      "fontWeight": "700",
      "fontSize": "15px",
      "color": _0x5f03d3["IZgKB"],
      "marginBottom": "10px"
    }
  }, _0x169836["id"] + " Shift \u2014 Next 30 Days"));
  const _0x1a91b9 = h("div", {
    "style": {
      "display": "flex",
      "flexDirection": "column",
      "gap": _0x5f03d3["McVis"]
    }
  });
  for (let _0x2a2db1 = 0; _0x5f03d3["OHzod"](_0x2a2db1, 30); _0x2a2db1++) {
    const _0xdd76f6 = addDays(TODAY, _0x2a2db1), _0x24d724 = meta(_0x5f03d3["dbAtW"](status, _0x169836, _0xdd76f6)), _0x159d20 = 0 === _0x2a2db1, _0x1c2d9b = {
        "display": "flex",
        "alignItems": "center",
        "gap": "10px",
        "padding": "9px 12px",
        "borderRadius": _0x5f03d3["NdDpc"],
        "background": _0x159d20 ? _0x5f03d3["PAfcE"](_0x169836["color"], "12") : _0x5f03d3["VbYPR"],
        "border": "1px solid " + (_0x159d20 ? _0x169836["color"] + "44" : "var(--border2)"),
        "cursor": "pointer",
        "transition": _0x5f03d3["KVJPG"],
        "animation": "pageIn 0.3s ease both"
      };
    _0x1c2d9b["animationDelay"] = Math["min"](_0x5f03d3["CHVlG"](0.02, _0x2a2db1), 0.3) + "s";
    const _0x20fe43 = h("div", {
      "style": _0x1c2d9b,
      "onClick": () => set({
        "tab": "Today",
        "viewOffset": daysBetween(TODAY, _0xdd76f6)
      })
    });
    _0x20fe43["onmouseenter"] = function () {
      this["style"]["transform"] = _0x5f03d3["bMLMI"], this["style"]["boxShadow"] = _0x5f03d3["kqmpO"];
    }, _0x20fe43["onmouseleave"] = function () {
      this["style"]["transform"] = "none", this["style"]["boxShadow"] = "none";
    }, _0x20fe43["appendChild"](h("div", {
      "class": _0x5f03d3["lTiFh"],
      "style": {
        "fontSize": "11px",
        "color": _0x159d20 ? _0x169836["color"] : _0x5f03d3["NJkTW"],
        "minWidth": _0x5f03d3["pVhZO"],
        "fontWeight": _0x159d20 ? "700" : "400"
      }
    }, formatShortDate(_0xdd76f6))), _0x20fe43["appendChild"](h("div", {
      "class": "badge",
      "style": {
        "background": _0x24d724["bg"],
        "color": _0x24d724["fg"],
        "border": "1px solid " + _0x24d724["br"]
      }
    }, _0x24d724["emoji"], " ", _0x24d724["short"])), _0x159d20 && _0x20fe43["appendChild"](_0x5f03d3["WwjbL"](h, "span", {
      "class": "mono",
      "style": {
        "fontSize": _0x5f03d3["NdDpc"],
        "color": _0x169836["color"],
        "marginLeft": "auto",
        "fontWeight": "700"
      }
    }, _0x5f03d3["fQkJm"])), _0x1a91b9["appendChild"](_0x20fe43);
  }
  return _0x3f1986["appendChild"](_0x5f03d3["UHBql"](h, "div", { "class": _0x5f03d3["Ypmvg"] }, _0x1a91b9)), _0x3f1986;
}
function renderBackToTodayButton(onClick, options = {}) {
  return h("button", {
    type: "button",
    class: "today-btn",
    ...options,
    style: {
      fontSize: "11px",
      ...options.style
    },
    onClick
  }, h("span", { "aria-hidden": "true" }, "\u21A9"), " Back to Today");
}
function renderSearchView() {
  const id = "shift-search-date";
  const dateInput = h("input", {
    id,
    type: "date", min: "0001-01-01", max: "9999-12-31",
    value: S.searchDate
  });
  const results = h("div", {
    id: "search-date-results",
    tabindex: "-1"
  });
  let searchTurn=0;
  function updateResults() {
    if(dateInput.value&&!dateInput.validity.valid)return;
    const turn=++searchTurn;
    S.searchDate = dateInput.value;
    const date=searchedTrackerDate(S.searchDate)||TODAY, key=trackerDateKey(date);
    function ready(){
      if(turn!==searchTurn||!results.isConnected)return;
      renderSearchResults(results);
      refreshTrackerShiftCards();
    }
    if(hasRota([key])){ready();return;}
    results.replaceChildren();showRotaMessage("Loading the rota…",null,results);
    void loadRota([key]).then(ready,()=>{
      if(turn!==searchTurn||!results.isConnected)return;
      results.replaceChildren();showRotaMessage("Couldn’t load this date. Check your connection and try again.",updateResults,results);
    });
  }
  function setSearchDate(date) {
    dateInput.value = [
      date.getFullYear(),
      date.getMonth() + 1,
      date.getDate()
    ].map((part, i) => String(part).padStart(i ? 2 : 4, "0")).join("-");
    updateResults();
  }
  function stepDate(offset) {
    const base = todayAtMidnight();
    if (dateInput.value) {
      const [year, month, day] = dateInput.value.split("-").map(Number);
      base.setFullYear(year, month - 1, day);
    }
    setSearchDate(addDays(base, offset));
  }
  function stepButton(symbol, label, offset) {
    return h("button", {
      type: "button",
      class: "nav-btn",
      "aria-label": label,
      title: label,
      "aria-controls": results.id,
      onClick: () => stepDate(offset)
    }, symbol);
  }
  dateInput.addEventListener("input", updateResults);
  dateInput.addEventListener("change", () => {
    if (dateInput.value !== S.searchDate)
      updateResults();
  });
  renderSearchResults(results);
  return h("div", { class: "page" }, h("label", {
    for: id,
    class: "search-date-label"
  }, "Search by Date"), renderBackToTodayButton(() => setSearchDate(todayAtMidnight()), {
    class: "today-btn search-date-today",
    "aria-controls": results.id
  }), h("div", { class: "search-date-stepper" }, stepButton("\u2212", "Previous day", -1), dateInput, stepButton("+", "Next day", 1)), results);
}
function renderSearchResults(_0x58d617) {
  const _0x16353f = {
    "PqIyw": function (_0x363550, _0x59b28e) {
      return _0x363550(_0x59b28e);
    },
    "hrkKA": "center",
    "LaoQI": "10px",
    "nzNri": "1px solid var(--border2)",
    "lAuBI": "pageIn 0.25s ease both",
    "brAoL": "28px",
    "aQLsT": "8px",
    "rTybw": "flex",
    "AXZJw": function (_0x2cbc0f, _0x288e62, _0x222d4b, _0x166ec7) {
      return _0x2cbc0f(_0x288e62, _0x222d4b, _0x166ec7);
    },
    "RgvGU": "600",
    "Mkjsi": "var(--text)",
    "msgEd": "1px",
    "UiEub": function (_0x174bfb, _0x1fea2c, _0x22bf83) {
      return _0x174bfb(_0x1fea2c, _0x22bf83);
    },
    "lVjbC": "Shift Summary",
    "pYdfO": "Sharing and clipboard access aren\u2019t available in this browser.",
    "hfcBH": "div",
    "izysW": "12px",
    "Wotbt": "share-btn"
  };
  if (_0x58d617["replaceChildren"](), S["searchDate"]) {
    const [_0x3ca9b8, _0x51ef96, _0x4e03fb] = S["searchDate"]["split"]("-")["map"](Number), _0x2b530e = searchedTrackerDate(S.searchDate);
    _0x58d617["appendChild"](h(_0x16353f["hfcBH"], {
      "style": {
        "fontWeight": _0x16353f["RgvGU"],
        "fontSize": "13px",
        "color": _0x16353f["Mkjsi"],
        "marginBottom": "8px"
      }
    }, "All shifts on " + _0x16353f["PqIyw"](formatDateLabel, _0x2b530e)));
    const _0x20d1cf = h("div", {
      "class": "card",
      "style": { "padding": "10px" }
    });
    SHIFTS["forEach"]((_0x2d93a1, _0xfcd042) => {
      const _0x121a09 = _0x16353f["PqIyw"](meta, status(_0x2d93a1, _0x2b530e)), _0x1a952b = {
          "display": "flex",
          "alignItems": _0x16353f["hrkKA"],
          "gap": _0x16353f["LaoQI"],
          "padding": "9px 0",
          "borderBottom": _0xfcd042 < SHIFTS["length"] - 1 ? _0x16353f["nzNri"] : "none",
          "animation": _0x16353f["lAuBI"]
        };
      _0x1a952b["animationDelay"] = 0.06 * _0xfcd042 + "s";
      const _0x134955 = h("div", { "style": _0x1a952b });
      _0x134955["appendChild"](h("div", {
        "style": {
          "width": _0x16353f["brAoL"],
          "height": _0x16353f["brAoL"],
          "borderRadius": _0x16353f["aQLsT"],
          "background": _0x2d93a1["color"] + "18",
          "border": "2px solid " + _0x2d93a1["color"],
          "display": _0x16353f["rTybw"],
          "alignItems": _0x16353f["hrkKA"],
          "justifyContent": "center",
          "fontWeight": "700",
          "fontSize": "14px",
          "color": _0x2d93a1["color"]
        }
      }, _0x2d93a1["id"])), _0x134955["appendChild"](h("div", {
        "style": {
          "flex": "1",
          "minWidth": "0"
        }
      }, _0x16353f["AXZJw"](h, "div", {
        "style": {
          "fontSize": "13px",
          "fontWeight": _0x16353f["RgvGU"],
          "color": _0x16353f["Mkjsi"]
        }
      }, _0x121a09["label"]), h("div", {
        "class": "mono",
        "style": {
          "fontSize": "10px",
          "color": "var(--text3)",
          "marginTop": _0x16353f["msgEd"]
        }
      }, _0x16353f["UiEub"](describeCyclePosition, _0x2d93a1, _0x2b530e)))), _0x134955["appendChild"](h("span", { "style": { "fontSize": "20px" } }, _0x121a09["emoji"])), _0x20d1cf["appendChild"](_0x134955);
    }), _0x58d617["appendChild"](_0x20d1cf);
    const _0x45e5d5 = h("p", {
      "role": "status",
      "style": {
        "fontSize": _0x16353f["izysW"],
        "color": "var(--text2)",
        "marginTop": "8px"
      }
    });
    _0x58d617["appendChild"](h("button", {
      "class": _0x16353f["Wotbt"],
      "onClick": async () => {
        const _0x4c0146 = [
          "Shift Summary \u2014 " + formatDateLabel(_0x2b530e),
          ""
        ];
        for (const _0x4a8d3c of SHIFTS) {
          const _0xfcfb62 = meta(status(_0x4a8d3c, _0x2b530e));
          _0x4c0146["push"](_0x4a8d3c["id"] + " Shift: " + _0xfcfb62["emoji"] + " " + _0xfcfb62["label"]);
        }
        const _0x2d4537 = _0x4c0146["join"]("\n");
        _0x45e5d5["textContent"] = "";
        try {
          navigator["share"] ? await navigator["share"]({
            "title": _0x16353f["lVjbC"],
            "text": _0x2d4537
          }) : navigator["clipboard"] ? (await navigator["clipboard"]["writeText"](_0x2d4537), _0x45e5d5["textContent"] = "Copied to clipboard.") : _0x45e5d5["textContent"] = _0x16353f["pYdfO"];
        } catch (_0x533fef) {
          "AbortError" !== _0x533fef["name"] && (_0x45e5d5["textContent"] = "Couldn\u2019t share this day.");
        }
      }
    }, "\uD83D\uDCE4  Share this day"), _0x45e5d5);
  }
}
function renderTrackerPanel(_0x1c9ca4, _0x2b58c4, _0x1a3a3f, _0x32c31f) {
  if (_0x2b58c4 === "Christmas & New Year") {
    _0x1c9ca4.replaceChildren(renderHolidayView());
    return;
  }
  const _0x5b26fa = {
    "MAzbR": function (_0x332931, _0x29d807, _0x16fa16) {
      return _0x332931(_0x29d807, _0x16fa16);
    },
    "VVEdL": function (_0x4c7a31, _0x23727f) {
      return _0x4c7a31 === _0x23727f;
    },
    "vfjUU": "Today",
    "PNwzY": function (_0x3617de, _0x128f77) {
      return _0x3617de === _0x128f77;
    },
    "dhijQ": "Search"
  };
  _0x1c9ca4["replaceChildren"](), "Today" !== _0x2b58c4 && _0x1c9ca4["appendChild"](_0x5b26fa["MAzbR"](renderShiftSummaryCard, _0x1a3a3f, _0x32c31f)), _0x5b26fa["VVEdL"](_0x5b26fa["vfjUU"], _0x2b58c4) && _0x1c9ca4["appendChild"](renderTodayView(_0x1a3a3f)), "Calendar" === _0x2b58c4 && _0x1c9ca4["appendChild"](renderCalendarView()), "Summary" === _0x2b58c4 && _0x1c9ca4["appendChild"](renderSummaryView()), _0x5b26fa["PNwzY"](_0x5b26fa["dhijQ"], _0x2b58c4) && _0x1c9ca4["appendChild"](renderSearchView());
}
function searchedTrackerDate(value) {
  if (typeof value !== "string" || !/^\d{4,}-\d{2}-\d{2}$/.test(value))
    return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setHours(0, 0, 0, 0);
  date.setFullYear(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}
function trackerShiftCardsDate() {
  return S.tab === "Search" ? searchedTrackerDate(S.searchDate) || TODAY : addDays(TODAY, S.viewOffset || 0);
}
let refreshTrackerShiftCards = () => {
};
const myShiftPreference = "padeswood-my-team-v1";
const myShiftHorizon = 14;
const myShiftDateFormat = new Intl.DateTimeFormat("en-GB", {weekday:"short",day:"numeric",month:"short"});
let myShiftTeam = "";
try {
  const saved = localStorage.getItem(myShiftPreference);
  if (teamCodes.includes(saved)) myShiftTeam = saved;
} catch {}

function myShiftIsWork(code) {
  return code === "D" || code === "N";
}
function myShiftDate(date) {
  return h("time", {datetime:trackerDateKey(date)}, myShiftDateFormat.format(date));
}
function renderMyShift() {
  const selector = h("select", {id:"my-shift-team"},
    h("option", {value:""}, "Choose team"),
    teamCodes.map(team => h("option", {value:team}, "Shift " + team)));
  selector.value = myShiftTeam;
  const todayLine = h("p", {class:"my-shift-today"});
  const note = h("p", {class:"my-shift-note"});
  const details = h("div", {class:"my-shift-details", "aria-live":"polite"});
  const card = h("section", {class:"card my-shift-card", "aria-labelledby":"my-shift-title"},
    h("div", {class:"my-shift-heading"},
      h("div", {}, h("h2", {id:"my-shift-title"}, "My Shift"), todayLine),
      h("label", {for:"my-shift-team"}, "My team", selector)),
    details, note);
  let revision = 0;
  function paint() {
    const turn = ++revision;
    const team = myShiftTeam;
    const date = TODAY;
    const record = rotaRows.get(trackerDateKey(date))?.[team];
    details.replaceChildren();
    details.hidden = !team;
    note.textContent = team ? "Standard rota. Personal swaps aren’t included." : "Pick A–E to see your next shift and days off.";
    if (!team) {
      todayLine.textContent = "Your rota at a glance";
      card.style.removeProperty("--my-shift-colour");
      return;
    }
    card.style.setProperty("--my-shift-colour", SHIFTS.find(shift => shift.id === team).color);
    function paintToday(current) {
      todayLine.textContent = current === "D" ? "Day shift today" : current === "N" ? "Night shift today" :
        current === "O" || current === "X" ? "Off today" : "Checking today’s shift…";
    }
    paintToday(record?.[0]);
    const days = Array.from({length:myShiftHorizon + 1}, (_, offset) => addDays(date, offset));
    const keys = days.map(trackerDateKey);
    function paintDates() {
      if (turn !== revision || !card.isConnected || date !== TODAY) return;
      const codes = keys.map(key => rotaRows.get(key)?.[team]?.[0]);
      paintToday(codes[0]);
      const next = codes.findIndex((code, i) => i > 0 && myShiftIsWork(code));
      const off = codes.findIndex(code => code === "O" || code === "X");
      const back = off < 0 ? -1 : codes.findIndex((code, i) => i > off && myShiftIsWork(code));
      const nextText = next < 0 ? "Not shown in the next 14 days" :
        [myShiftDate(days[next]), codes[next] === "N" ? " · Night shift" : " · Day shift"];
      const offText = off < 0 ? "Not shown in the next 14 days" :
        back < 0 ? ["From ", myShiftDate(days[off])] :
        off === 0 ? ["Through ", myShiftDate(days[back - 1])] :
        back - off === 1 ? myShiftDate(days[off]) :
        [myShiftDate(days[off]), " to ", myShiftDate(days[back - 1])];
      details.replaceChildren(h("dl", {},
        h("div", {}, h("dt", {}, "Next shift"), h("dd", {}, nextText)),
        h("div", {}, h("dt", {}, off === 0 ? "Days off now" : "Next days off"), h("dd", {}, offText))));
    }
    if (hasRota(keys)) {
      queueMicrotask(paintDates);
      return;
    }
    details.textContent = "Checking your upcoming shifts…";
    void loadRota(keys).then(paintDates, () => {
      if (turn !== revision || !card.isConnected || date !== TODAY) return;
      details.replaceChildren(h("p", {}, "Couldn’t load your upcoming shifts. ",
        h("button", {type:"button",class:"today-btn",onClick:paint}, "Try again")));
    });
  }
  selector.addEventListener("change", () => {
    myShiftTeam = teamCodes.includes(selector.value) ? selector.value : "";
    try {
      if (myShiftTeam) localStorage.setItem(myShiftPreference, myShiftTeam);
      else localStorage.removeItem(myShiftPreference);
    } catch {}
    paint();
  });
  paint();
  return card;
}

function renderTrackerReady() {
  const _0xf33727 = {
      "DqBAB": function (_0x3a617c, _0xb1dd9c) {
        return _0x3a617c !== _0xb1dd9c;
      },
      "eRZLa": function (_0x4a14bb, _0x4f5e23) {
        return _0x4a14bb === _0x4f5e23;
      },
      "fCQuP": "aria-pressed",
      "YVzWv": function (_0x103b4d, _0x102daa) {
        return _0x103b4d(_0x102daa);
      },
      "bSZrg": function (_0x1a18d0, _0x2c1e73, _0x35a81a, _0x1028dd, _0x267215) {
        return _0x1a18d0(_0x2c1e73, _0x35a81a, _0x1028dd, _0x267215);
      },
      "tdmvq": "(display-mode:standalone)",
      "Mqcir": function (_0x477d9d, _0x126bc0) {
        return _0x477d9d && _0x126bc0;
      },
      "xdnDN": "12px",
      "dfwau": "var(--text)",
      "RkUdX": "Open in Safari \u2192 Share \u2B06 \u2192 \"Add to Home Screen\"",
      "XMlSV": "var(--text2)",
      "NGRvR": "var(--mono)",
      "RCXqJ": "1px",
      "wAJOK": "pointer",
      "vdXuy": "4px 10px",
      "hJurr": "20px",
      "oPtAj": "grid",
      "COkqB": function (_0x35a5cb, _0xe74d45, _0x2ba9aa) {
        return _0x35a5cb(_0xe74d45, _0x2ba9aa);
      },
      "AOacg": "pill",
      "QuYiL": "var(--bg3)",
      "BouKi": "9px 4px",
      "ewhCW": "center",
      "FoohU": "none",
      "CjXQs": function (_0xbc2739, _0x42e409, _0xce8dd, _0x2e4ef2) {
        return _0xbc2739(_0x42e409, _0xce8dd, _0x2e4ef2);
      },
      "hkIkg": "div",
      "dCmkn": "18px",
      "CFpqq": "14px",
      "lHSvU": "9px",
      "AKyfH": "mono",
      "XYPOu": "700",
      "VcyRv": ".06em",
      "gBvde": "var(--text3)",
      "gwoFN": "3px",
      "nNPTq": function (_0x3ec1ef, _0x3f361c, _0x2e4964, _0xbf07e4) {
        return _0x3ec1ef(_0x3f361c, _0x2e4964, _0xbf07e4);
      },
      "JuyMP": "true",
      "CHiLK": "flex",
      "IOFvz": "touch",
      "LvsQy": "tracker-view",
      "rVpWw": "button",
      "LhJVf": " active",
      "fNiZC": "wrap",
      "rShtu": function (_0x2ee617, _0xddcab8, _0x523b4e, _0x29a4a0, _0x925a62) {
        return _0x2ee617(_0xddcab8, _0x523b4e, _0x29a4a0, _0x925a62);
      }
    }, {
      focus: _0x4b69cc,
      tab: _0x538de3,
      banner: _0x323a61
    } = S, _0x5a867f = SHIFTS["find"](_0x22f56b => _0x22f56b["id"] === _0x4b69cc), _0x48bd4e = addDays(TODAY, S["viewOffset"] || 0), _0x20609e = /iphone|ipad|ipod/i["test"](navigator["userAgent"]), _0x18391b = window["navigator"]["standalone"] || matchMedia(_0xf33727["tdmvq"])["matches"], _0x56b55a = document["getElementById"]("app");
  _0x56b55a.style.setProperty("--tracker-shift-sweep", _0x5a867f?.color ?? "");
  _0x56b55a["innerHTML"] = "", _0xf33727["Mqcir"](_0x323a61, _0x20609e) && !_0x18391b && _0x56b55a["appendChild"](h("div", { "class": "ios-banner" }, h("p", {
    "style": {
      "fontSize": _0xf33727["xdnDN"],
      "color": "var(--text2)",
      "lineHeight": "1.5",
      "flex": "1"
    }
  }, h("strong", { "style": { "color": _0xf33727["dfwau"] } }, "\uD83D\uDCF1 Add to Home Screen "), _0xf33727["RkUdX"]), h("button", {
    "style": {
      "background": "none",
      "border": "1px solid var(--border)",
      "borderRadius": "6px",
      "color": _0xf33727["XMlSV"],
      "fontSize": "10px",
      "fontFamily": _0xf33727["NGRvR"],
      "letterSpacing": _0xf33727["RCXqJ"],
      "textTransform": "uppercase",
      "cursor": _0xf33727["wAJOK"],
      "padding": _0xf33727["vdXuy"]
    },
    "onClick": () => set({ "banner": !1 })
  }, "Close"))), _0x56b55a["appendChild"](h("h1", {
    "style": {
      "fontSize": _0xf33727["hJurr"],
      "fontWeight": "700",
      "letterSpacing": "-0.03em",
      "color": "var(--text)",
      "margin": "0 0 14px"
    }
  }, "Padeswood Shift Tracker"));
  if (_0x538de3 === "Today") _0x56b55a.appendChild(renderMyShift());
  function buildShiftCards(date) {
    const _0x4572ab = h("div", {
      "id": "tracker-shift-cards",
      "style": {
        "display": _0xf33727["oPtAj"],
        "gridTemplateColumns": "repeat(5,1fr)",
        "gap": "6px",
        "marginBottom": _0xf33727["xdnDN"]
      }
    });
    for (const _0x54a611 of SHIFTS) {
      const _0x18e4b1 = meta(status(_0x54a611, date)), _0x4d0077 = _0x54a611["id"] === _0x4b69cc, _0x1bbefb = S["breakLabelsTrial"] ? _0xf33727["COkqB"](getLongBreakPhaseShort, _0x54a611, date) : "", _0x37d55c = formatCycleCompletion(_0x54a611, date);
      _0x4572ab["appendChild"](h("div", {
        "class": _0xf33727["AOacg"],
        "style": {
          "background": _0x4d0077 ? "var(--bg2)" : _0xf33727["QuYiL"],
          "border": "2px solid " + (_0x4d0077 ? _0x54a611["color"] : "var(--border)"),
          "borderRadius": "12px",
          "padding": _0xf33727["BouKi"],
          "textAlign": _0xf33727["ewhCW"],
          "boxShadow": _0x4d0077 ? "0 3px 12px " + _0x54a611["color"] + "30" : _0xf33727["FoohU"]
        },
        "onClick": () => set({ "focus": _0x54a611["id"] })
      }, _0xf33727["CjXQs"](h, _0xf33727["hkIkg"], {
        "style": {
          "fontSize": _0xf33727["dCmkn"],
          "fontWeight": "700",
          "color": _0x54a611["color"]
        }
      }, _0x54a611["id"]), h("div", {
        "style": {
          "fontSize": _0xf33727["CFpqq"],
          "margin": "2px 0"
        }
      }, _0x18e4b1["emoji"]), h("div", {
        "class": "badge",
        "style": {
          "background": _0x18e4b1["bg"],
          "color": _0x18e4b1["fg"],
          "border": "1px solid " + _0x18e4b1["br"],
          "fontSize": _0xf33727["lHSvU"]
        }
      }, _0x18e4b1["short"]), h(_0xf33727["hkIkg"], {
        "class": _0xf33727["AKyfH"],
        "style": {
          "fontSize": "8px",
          "fontWeight": _0xf33727["XYPOu"],
          "letterSpacing": _0xf33727["VcyRv"],
          "color": _0x4d0077 ? _0x54a611["color"] : _0xf33727["gBvde"],
          "marginTop": _0xf33727["gwoFN"]
        }
      }, _0x37d55c), _0x1bbefb ? _0xf33727["nNPTq"](h, "div", {
        "class": "mono",
        "style": {
          "fontSize": "8px",
          "fontWeight": "700",
          "letterSpacing": _0xf33727["VcyRv"],
          "color": _0x54a611["color"],
          "marginTop": "2px"
        }
      }, _0x1bbefb) : null));
    }
    return _0x4572ab;
  }
  refreshTrackerShiftCards = () => {
    const cards = document.getElementById("tracker-shift-cards");
    if (cards)
      cards.replaceWith(buildShiftCards(trackerShiftCardsDate()));
  };
  _0x56b55a["appendChild"](buildShiftCards(trackerShiftCardsDate())), _0x56b55a["appendChild"](h("div", {
    "class": "suite-divider",
    "aria-hidden": _0xf33727["JuyMP"]
  }));
  const _0x497fb9 = h(_0xf33727["hkIkg"], {
      "id": "tracker-views",
      "role": "group",
      "aria-label": "Tracker views",
      "style": {
        "display": _0xf33727["CHiLK"],
        "gap": "3px",
        "background": _0xf33727["QuYiL"],
        "borderRadius": "11px",
        "padding": _0xf33727["gwoFN"],
        "marginBottom": "14px",
        "overflowX": "auto",
        "WebkitOverflowScrolling": _0xf33727["IOFvz"],
        "scrollbarWidth": "none"
      }
    }), _0x25ff5b = _0xf33727["COkqB"](h, _0xf33727["hkIkg"], { "id": _0xf33727["LvsQy"] });
  for (const _0x1de0e1 of TABS)
    _0x497fb9["appendChild"](_0xf33727["nNPTq"](h, _0xf33727["rVpWw"], {
      "type": "button",
      "class": "tab" + (_0x538de3 === _0x1de0e1 ? _0xf33727["LhJVf"] : ""),
      "aria-label": _0x1de0e1,
      "aria-pressed": _0xf33727["eRZLa"](_0x538de3, _0x1de0e1),
      "onClick": () => {
        if (S.tab !== _0x1de0e1) set({tab:_0x1de0e1});
      }
    }, trackerTabLabel(_0x1de0e1)));
  _0x56b55a["append"](_0x497fb9, _0x25ff5b), renderTrackerPanel(_0x25ff5b, _0x538de3, _0x5a867f, _0x48bd4e), _0x56b55a["appendChild"](h("div", {
    "class": "suite-divider",
    "aria-hidden": "true"
  }));
  const _0x3f3c16 = h(_0xf33727["hkIkg"], {
    "style": {
      "display": "flex",
      "gap": "10px",
      "marginTop": "14px",
      "justifyContent": "center",
      "flexWrap": _0xf33727["fNiZC"]
    }
  });
  for (const _0x6db553 of SHIFTS)
    _0x3f3c16["appendChild"](_0xf33727["rShtu"](h, _0xf33727["hkIkg"], {
      "style": {
        "display": "flex",
        "alignItems": "center",
        "gap": "4px"
      }
    }, h("div", {
      "style": {
        "width": "9px",
        "height": "9px",
        "borderRadius": "2px",
        "background": _0x6db553["color"]
      }
    }), h("span", {
      "class": "mono",
      "style": {
        "fontSize": _0xf33727["lHSvU"],
        "color": "var(--text2)"
      }
    }, _0x6db553["id"] + " Shift")));
  _0x56b55a["appendChild"](_0x3f3c16);
}
function refreshDay() {
  const _0x1a1eaa = {
    "npUcf": function (_0x590cdc, _0x168b7d, _0x3d1643) {
      return _0x590cdc(_0x168b7d, _0x3d1643);
    }
  };
  if (document["hidden"])
    return;
  const _0x5a470e = todayAtMidnight();
  if (+_0x5a470e === +TODAY)
    return;
  const _0x11fab9 = {};
  S["viewOffset"] && (_0x11fab9["viewOffset"] = _0x1a1eaa["npUcf"](daysBetween, _0x5a470e, _0x1a1eaa["npUcf"](addDays, TODAY, S["viewOffset"]))), S["year"] === TODAY["getFullYear"]() && S["month"] === TODAY["getMonth"]() && (_0x11fab9["year"] = _0x5a470e["getFullYear"](), _0x11fab9["month"] = _0x5a470e["getMonth"]()), TODAY = _0x5a470e, set(_0x11fab9);
}
document.addEventListener("visibilitychange",refreshDay);
 window.addEventListener("pageshow",refreshDay);setInterval(refreshDay,60000);renderTrackerApp();
 if("serviceWorker" in navigator&&location.pathname.startsWith("/shift-tracker/shift-tracker/"))
  navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).catch(()=>{});
function trackerTabLabel(name) {
  if (name !== "Christmas & New Year")
    return name;
  return [
    h("span", {
      class: "tab-label-wide",
      "aria-hidden": "true"
    }, name),
    h("span", {
      class: "tab-label-short",
      "aria-hidden": "true"
    }, "Holidays")
  ];
}
function renderHolidayView() {
  return h("section", {
    class: "holiday-view",
    "aria-label": "Christmas & New Year rota"
  }, h("h2", { class: "holiday-heading" }, "Christmas & New Year"), renderHolidayLookups(date => {
    set({
      tab: "Search",
      searchDate: date
    });
    const result = document.getElementById("search-date-results");
    result?.focus({ preventScroll: true });
    result?.scrollIntoView({ block: "start" });
  }));
}
function renderHolidayLookups(selectDate) {
  const panels = document.createDocumentFragment();
  const holidays = [
    {
      key: "christmas",
      title: "Christmas shifts",
      dayName: "Christmas Day",
      month: 11,
      day: 25,
      ends: "Boxing Day"
    },
    {
      key: "boxing-day",
      title: "Boxing Day shifts",
      dayName: "Boxing Day",
      month: 11,
      day: 26,
      ends: "27 December"
    },
    {
      key: "new-years-eve",
      title: "New Year\u2019s Eve shifts",
      dayName: "New Year\u2019s Eve",
      month: 11,
      day: 31,
      ends: "New Year\u2019s Day"
    },
    {
      key: "new-year",
      title: "New Year\u2019s Day shifts",
      dayName: "New Year\u2019s Day",
      month: 0,
      day: 1,
      ends: "2 January"
    }
  ];
  const saved = renderHolidayLookups.views ??= new Map();
  for (const holiday of holidays) {
    if (!saved.has(holiday.key))
      saved.set(holiday.key, {
        open: false,
        shift: ""
      });
    panels.append(renderHolidayLookup(holiday, saved.get(holiday.key), selectDate));
  }
  return panels;
}
function renderHolidayLookup({key, title, dayName, month, day, ends}, saved, selectDate) {
  const year = TODAY.getFullYear();
  const first = TODAY > new Date(year, month, day) ? year + 1 : year;
  const last = first + 24;
  const pickerId = "holiday-shift-" + key;
  const picker = h("select", {
    id: pickerId,
    class: "holiday-picker"
  }, h("option", { value: "" }, "All shifts"), SHIFTS.map(shift => h("option", { value: shift.id }, "Shift " + shift.id)));
  picker.value = saved.shift;
  const summary = h("p", {
    class: "holiday-filter-count",
    role: "status"
  });
  const rows = h("tbody");
  const table = h("table", { "aria-label": dayName + " rota" }, h("thead", {}, h("tr", {}, [
    "Year",
    "Day shift",
    "Night shift"
  ].map(text => h("th", { scope: "col" }, text)))), rows);
  const lookup = h("details", {
    class: "holiday-lookup",
    "data-holiday": key
  }, h("summary", {}, title), h("div", { class: "holiday-content" }, h("p", { class: "holiday-range" }, first + "\u2013" + last), h("div", { class: "holiday-filter" }, h("label", { for: pickerId }, "Filter by shift"), picker), summary, h("p", { class: "holiday-note" }, "Night shift runs into " + ends + ". Based on the standard rota, without swaps. Tap a year for the full rota."), table));
  function crew(assignments, code) {
    const cell = h("td");
    for (const {shift, ordinal, duty} of assignments.filter(row => row.code === code)) {
      const dot = h("span", {
        class: "holiday-crew-dot",
        "aria-hidden": "true",
        style: { backgroundColor: shift.color }
      });
      cell.append(h("span", { class: "holiday-assignment" }, h("span", { class: "holiday-crew" }, dot, "Shift " + shift.id), h("span", { class: "holiday-turn" }, ordinal + " " + duty)));
    }
    if (!cell.childElementCount) {
      cell.textContent = saved.shift ? "\u2014" : "None on rota";
      if (saved.shift)
        cell.setAttribute("aria-label", "Shift " + saved.shift + " not on " + (code === "D" ? "days" : "nights"));
    }
    return cell;
  }
  const rota = Array.from({ length: 25 }, (_, i) => {
    const year = first + i;
    const date = new Date(year, month, day);
    const working = SHIFTS.flatMap(shift => {
      const code = status(shift, date);
      return code === "D" || code === "N" ? [{
          shift,
          code,
          ordinal: rotaOrdinal(shift,date),
          duty: code === "D" ? "day" : "night"
        }] : [];
    });
    return {
      year,
      working
    };
  });
  function draw() {
    const visible = saved.shift ? rota.map(({year, working}) => ({
      year,
      working: working.filter(({shift}) => shift.id === saved.shift)
    })).filter(row => row.working.length) : rota;
    summary.textContent = saved.shift ? "Shift " + saved.shift + " works " + visible.length + " of these 25 years." : "";
    summary.hidden = !saved.shift;
    table.hidden = !visible.length;
    rows.replaceChildren();
    for (const {year, working} of visible) {
      const dateKey = [
        year,
        month + 1,
        day
      ].map((part, i) => String(part).padStart(i ? 2 : 4, "0")).join("-");
      const button = h("button", {
        type: "button",
        class: "holiday-year",
        "aria-controls": "search-date-results"
      }, String(year));
      rows.append(h("tr", {
        class: year === first ? "holiday-this-year" : "",
        onClick: () => selectDate(dateKey)
      }, h("th", year === first ? {
        scope: "row",
        "aria-current": "true"
      } : { scope: "row" }, button), crew(working, "D"), crew(working, "N")));
    }
  }
  picker.addEventListener("change", () => {
    saved.shift = picker.value;
    draw();
  });
  lookup.open = saved.open;
  lookup.addEventListener("toggle", () => {
    saved.open = lookup.open;
  });
  draw();
  return lookup;
}
(function enableShiftSwipe() {
  const app = document.getElementById("app");
  if (!app)
    return;
  const controls = "button,a,input,select,textarea,summary,label,[contenteditable]:not([contenteditable=\"false\"]),[role=\"button\"],[role=\"tab\"],[role=\"slider\"]";
  let start = null, guardUntil = 0, dragPanel = null, dragDistance = 0, spring = null;
  const transform = x => "translate3d(" + x + "px,0,0)";
  function returnToRest(animate = true) {
    const panel = dragPanel, distance = dragDistance;
    dragPanel = null;
    dragDistance = 0;
    if (!panel)
      return;
    if (animate && distance && panel.isConnected && typeof panel.animate === "function") {
      spring = panel.animate([
        {
          transform: transform(distance),
          offset: 0
        },
        {
          transform: transform(-distance * 0.09),
          offset: 0.64
        },
        {
          transform: transform(0),
          offset: 1
        }
      ], {
        duration: 330,
        easing: "cubic-bezier(.22,.8,.36,1)"
      });
    }
    panel.style.removeProperty("transform");
  }
  function isHorizontalScroller(element) {
    for (let node = element; node && node !== app; node = node.parentElement) {
      if (node.scrollWidth > node.clientWidth + 2 && /^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowX))
        return true;
    }
    return false;
  }
  app.addEventListener("touchstart", event => {
    start = null;
    guardUntil = 0;
    const target = event.target;
    if (event.touches.length !== 1) {
      returnToRest();
      return;
    }
    spring?.cancel();
    spring = null;
    if (!(target instanceof Element) || target.closest(controls) || isHorizontalScroller(target))
      return;
    const touch = event.touches[0];
    if (touch.clientX <= 24 || touch.clientX >= document.documentElement.clientWidth - 24)
      return;
    start = {
      id: touch.identifier,
      x: touch.clientX,
      y: touch.clientY
    };
  }, { passive: true });
  app.addEventListener("touchmove", event => {
    if (!start)
      return;
    if (event.touches.length !== 1) {
      start = null;
      returnToRest();
      return;
    }
    const touch = event.touches[0], dx = touch.clientX - start.x;
    const x = Math.abs(dx), y = Math.abs(touch.clientY - start.y);
    if (touch.identifier !== start.id || !dragPanel && y >= 12 && y > x) {
      start = null;
      returnToRest();
      return;
    }
    if (!dragPanel && (x < 10 || x < y * 1.6))
      return;
    const outward = S.focus === SHIFTS[0]?.id && dx > 0 || S.focus === SHIFTS[SHIFTS.length - 1]?.id && dx < 0;
    if (!outward) {
      returnToRest(false);
      return;
    }
    if (!dragPanel?.isConnected)
      dragPanel = document.getElementById("tracker-view");
    if (!dragPanel)
      return;
    if (event.cancelable)
      event.preventDefault();
    dragDistance = Math.sign(dx) * 28 * (1 - Math.exp(-x / 70));
    dragPanel.style.setProperty("transform", transform(dragDistance));
  }, { passive: false });
  app.addEventListener("touchcancel", () => {
    start = null;
    returnToRest();
  }, { passive: true });
  app.addEventListener("touchend", event => {
    const from = start, stretched = !!dragPanel;
    start = null;
    returnToRest();
    if (stretched) {
      if (event.cancelable)
        event.preventDefault();
      guardUntil = performance.now() + 350;
    }
    if (!from || event.touches.length || event.changedTouches.length !== 1)
      return;
    const touch = event.changedTouches[0];
    if (touch.identifier !== from.id)
      return;
    const dx = touch.clientX - from.x, dy = touch.clientY - from.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.6)
      return;
    if (event.cancelable)
      event.preventDefault();
    guardUntil = performance.now() + 350;
    const index = SHIFTS.findIndex(shift => shift.id === S.focus);
    const direction = dx < 0 ? 1 : -1;
    const next = SHIFTS[index + direction];
    if (index < 0 || !next)
      return;
    set({ focus: next.id });
    const view = document.querySelector("#tracker-view > .page");
    if (typeof view?.animate === "function") {
      view.classList.add("shift-swipe-arrival");
      view.animate([
        {
          transform: "translate3d(" + direction * 18 + "px,0,0)",
          opacity: 0.72
        },
        {
          transform: "translate3d(0,0,0)",
          opacity: 1
        }
      ], {
        duration: 250,
        easing: "cubic-bezier(.22,1,.36,1)"
      });
    }
  }, { passive: false });
  app.addEventListener("click", event => {
    if (event.detail && performance.now() < guardUntil) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}());
