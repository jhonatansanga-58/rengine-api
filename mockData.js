// mockData.js

const MOCK_DATA = [
  {
    id: 1,
    target: "grupogoit.cloud",
    vulnerabilitiesCount: 9999,
    vulnerabilities: [
      {
        id: 1088,
        source: "DALFOX",
        title: "XSS (Cross Site Scripting)",
        cwe: "CWE-79",
        severity: "MEDIUM",
        vulnerableUrl: "https://kron.grupogoit.cloud/%5C.jsonconfirm.call(null,1)?=",
        status: "OPEN",
        discoveredOn: "Jul 08, 2026 22:56",
        type: "XSS",
        description: "Evidence: 1 line: c\\\":[\\\"\\\",\\\"%5C.jsonconfirm.call(null,1)?=\\\"],\\\"i\\\":false,\\\"f\\\":[[\\\"\\\",{\\\"child <br> Payload: Reflected Payload in JS: =confirm.call(null,1) <br>",
        httpRequest: "GET /%5C.jsonconfirm.call(null,1)?= HTTP/1.1\r\nHost: kron.grupogoit.cloud\r\nUser-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) Dalfox/2.9\r\nAccept: */*\r\nAccept-Encoding: gzip, deflate\r\nConnection: close\r\n\r\n",
        httpResponse: "HTTP/1.1 200 OK\r\nDate: Wed, 08 Jul 2026 22:56:14 GMT\r\nContent-Type: text/html; charset=utf-8\r\nConnection: close\r\nVary: Accept-Encoding\r\nContent-Length: 1240\r\n\r\n<!DOCTYPE html><html><body><script>var data = {\"c\\\":[\"\",\"%5C.jsonconfirm.call(null,1)?=\"],\"i\":false,\"f\":[[\"\",{\"child\":true}]};</script></body></html>"
      },
      {
        id: 1089,
        source: "DALFOX",
        title: "XSS (Cross Site Scripting)",
        cwe: "CWE-79",
        severity: "MEDIUM",
        vulnerableUrl: "https://kron.grupogoit.cloud/%5C.jsonprompt.apply(null,[1])?=",
        status: "OPEN",
        discoveredOn: "Jul 08, 2026 22:56",
        type: "XSS",
        description: "Evidence: Reflected payload in apply prompt logic. <br> Payload: =prompt.apply(null,[1]) <br>",
        httpRequest: "GET /%5C.jsonprompt.apply(null,[1])?= HTTP/1.1\r\nHost: kron.grupogoit.cloud\r\nUser-Agent: Dalfox/2.9\r\nConnection: close\r\n\r\n",
        httpResponse: "HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nConnection: close\r\n\r\n[{\"data\":\"prompt.apply(null,[1])\"}]"
      },
      {
        id: 1090,
        source: "DALFOX",
        title: "XSS (Cross Site Scripting)",
        cwe: "CWE-79",
        severity: "MEDIUM",
        vulnerableUrl: "https://kron.grupogoit.cloud/%5C.jsonprompt(1)?=",
        status: "OPEN",
        discoveredOn: "Jul 08, 2026 22:57",
        type: "XSS",
        description: "Evidence: Reflected payload in jsonprompt. <br> Payload: =prompt(1) <br>",
        httpRequest: "GET /%5C.jsonprompt(1)?= HTTP/1.1\r\nHost: kron.grupogoit.cloud\r\nUser-Agent: Dalfox/2.9\r\n\r\n",
        httpResponse: "HTTP/1.1 200 OK\r\nContent-Type: text/html\r\n\r\n{\"status\":\"prompt(1)\"}"
      },
      {
        id: 1091,
        source: "DALFOX",
        title: "XSS (Cross Site Scripting)",
        cwe: "CWE-79",
        severity: "MEDIUM",
        vulnerableUrl: "https://kron.grupogoit.cloud/%5C.jsonalert.call(null,1)?=",
        status: "OPEN",
        discoveredOn: "Jul 08, 2026 22:57",
        type: "XSS",
        description: "Evidence: Reflected payload in alert.call. <br> Payload: =alert.call(null,1) <br>",
        httpRequest: "GET /%5C.jsonalert.call(null,1)?= HTTP/1.1\r\nHost: kron.grupogoit.cloud\r\n\r\n",
        httpResponse: "HTTP/1.1 200 OK\r\n\r\n{\"response\":\"alert.call(null,1)\"}"
      },
      {
        id: 1092,
        source: "DALFOX",
        title: "XSS (Cross Site Scripting)",
        cwe: "CWE-79",
        severity: "MEDIUM",
        vulnerableUrl: "https://kron.grupogoit.cloud/%5C.jsonprint(1)?=",
        status: "OPEN",
        discoveredOn: "Jul 08, 2026 22:58",
        type: "XSS",
        description: "Evidence: Reflected print(1) payload. <br> Payload: =print(1) <br>",
        httpRequest: "GET /%5C.jsonprint(1)?= HTTP/1.1\r\nHost: kron.grupogoit.cloud\r\n\r\n",
        httpResponse: "HTTP/1.1 200 OK\r\n\r\n{\"print\":\"print(1)\"}"
      },
      {
        id: 1093,
        source: "NUCLEI",
        title: "Apache Airflow Web UI Default Login",
        cwe: "CWE-287",
        severity: "HIGH",
        vulnerableUrl: "https://airflow.grupogoit.cloud/login",
        status: "OPEN",
        discoveredOn: "Jul 09, 2026 01:12",
        type: "Broken Authentication",
        description: "Apache Airflow administration console is accessible with default credentials admin/admin.",
        httpRequest: "POST /login HTTP/1.1\r\nHost: airflow.grupogoit.cloud\r\nContent-Type: application/x-www-form-urlencoded\r\n\r\nusername=admin&password=admin",
        httpResponse: "HTTP/1.1 302 FOUND\r\nLocation: /admin/\r\nSet-Cookie: session=...; Path=/; HttpOnly"
      },
      {
        id: 1094,
        source: "NUCLEI",
        title: "Git Repository Exposed",
        cwe: "CWE-538",
        severity: "CRITICAL",
        vulnerableUrl: "https://grupogoit.cloud/.git/config",
        status: "OPEN",
        discoveredOn: "Jul 09, 2026 01:15",
        type: "Information Disclosure",
        description: "The .git repository is publicly accessible, potentially exposing source code, developer notes, and credentials.",
        httpRequest: "GET /.git/config HTTP/1.1\r\nHost: grupogoit.cloud\r\n\r\n",
        httpResponse: "HTTP/1.1 200 OK\r\nContent-Length: 311\r\n\r\n[core]\r\n\trepositoryformatversion = 0\r\n\tfilemode = true\r\n\tbare = false\r\n\tlogallrefupdates = true\r\n[remote \"origin\"]\r\n\turl = git@github.com:grupogoit/main-portal.git"
      },
      {
        id: 1095,
        source: "NUCLEI",
        title: "TLS Certificate Expiration Notice",
        cwe: "CWE-295",
        severity: "LOW",
        vulnerableUrl: "https://grupogoit.cloud",
        status: "OPEN",
        discoveredOn: "Jul 09, 2026 01:20",
        type: "SSL/TLS",
        description: "The SSL/TLS certificate expires in less than 30 days.",
        httpRequest: "GET / HTTP/1.1\r\nHost: grupogoit.cloud\r\n\r\n",
        httpResponse: "Certificate details:\r\nSubject: CN=grupogoit.cloud\r\nIssuer: Let's Encrypt Authority X3\r\nValidity: Expire on 2026-08-15"
      }
    ]
  },
  {
    id: 2,
    target: "grupogoit.com",
    vulnerabilitiesCount: 171,
    vulnerabilities: [
      {
        id: 2011,
        source: "DALFOX",
        title: "XSS (Cross Site Scripting)",
        cwe: "CWE-79",
        severity: "MEDIUM",
        vulnerableUrl: "https://grupogoit.com/search?q=%3Cscript%3Ealert(1)%3C/script%3E",
        status: "OPEN",
        discoveredOn: "Jul 08, 2026 23:10",
        type: "XSS",
        description: "Evidence: Reflective XSS on search query parameters.<br>Payload: &lt;script&gt;alert(1)&lt;/script&gt;",
        httpRequest: "GET /search?q=%3Cscript%3Ealert(1)%3C/script%3E HTTP/1.1\r\nHost: grupogoit.com\r\n\r\n",
        httpResponse: "HTTP/1.1 200 OK\r\nContent-Type: text/html\r\n\r\nSearch results for: <script>alert(1)</script>"
      },
      {
        id: 2012,
        source: "NUCLEI",
        title: "Outdated WordPress Version (6.1)",
        cwe: "CWE-937",
        severity: "LOW",
        vulnerableUrl: "https://grupogoit.com/wp-links-opml.php",
        status: "OPEN",
        discoveredOn: "Jul 08, 2026 23:45",
        type: "Outdated Software",
        description: "WordPress version 6.1 is outdated and contains multiple known vulnerabilities.",
        httpRequest: "GET /wp-links-opml.php HTTP/1.1\r\nHost: grupogoit.com\r\n\r\n",
        httpResponse: "HTTP/1.1 200 OK\r\n\r\n<!-- generator=\"WordPress/6.1\" -->"
      }
    ]
  },
  {
    id: 3,
    target: "aegis.grupogoit.cloud",
    vulnerabilitiesCount: 28,
    vulnerabilities: [
      {
        id: 3001,
        source: "NUCLEI",
        title: "Direct Directory Listing",
        cwe: "CWE-548",
        severity: "MEDIUM",
        vulnerableUrl: "https://aegis.grupogoit.cloud/uploads/",
        status: "OPEN",
        discoveredOn: "Jul 09, 2026 05:22",
        type: "Directory Traversal",
        description: "Directory listing is enabled on /uploads/ folder, exposing uploaded files.",
        httpRequest: "GET /uploads/ HTTP/1.1\r\nHost: aegis.grupogoit.cloud\r\n\r\n",
        httpResponse: "HTTP/1.1 200 OK\r\n\r\nIndex of /uploads/<br><a href=\"test.pdf\">test.pdf</a>"
      }
    ]
  },
  {
    id: 4,
    target: "govision.grupogoit.cloud",
    vulnerabilitiesCount: 22,
    vulnerabilities: [
      {
        id: 4001,
        source: "NUCLEI",
        title: "CORS Wildcard Allowed",
        cwe: "CWE-942",
        severity: "LOW",
        vulnerableUrl: "https://govision.grupogoit.cloud/api/v1/info",
        status: "OPEN",
        discoveredOn: "Jul 09, 2026 07:11",
        type: "Misconfiguration",
        description: "Access-Control-Allow-Origin header is set to '*', allowing arbitrary domains to read API responses.",
        httpRequest: "GET /api/v1/info HTTP/1.1\r\nHost: govision.grupogoit.cloud\r\nOrigin: https://evil.com\r\n\r\n",
        httpResponse: "HTTP/1.1 200 OK\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Credentials: true\r\nContent-Type: application/json"
      }
    ]
  }
];

export default MOCK_DATA;
