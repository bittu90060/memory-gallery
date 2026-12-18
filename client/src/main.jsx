
import React, {
  useEffect,
  useState,
  useRef,
} from "react";

import { createRoot } from "react-dom/client";

import {
  Camera,
  Upload,
  Images,
  ShieldCheck,
  LogOut,
  Folder,
  FolderOpen,
  Download,
  Trash2,
  X,
  ArrowLeft,
  RefreshCw,
  ChevronRight,
  FileText,
  Play,
} from "lucide-react";

import "./style.css";

// ==========================================
// API CONFIGURATION
// ==========================================

async function api(url, options = {}) {
  const response = await fetch("/api" + url, {
    ...options,
    credentials: "same-origin",
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.error ||
      data?.message ||
      `Request failed: ${response.status}`
    );
  }

  if (data === null && response.status !== 204) {
    throw new Error("Invalid server response");
  }

  return data;
}

// ==========================================
// MAIN APPLICATION
// ==========================================

function App() {
  const [user, U] = useState(null);
  const [config, C] = useState(null);
  const [page, P] = useState("home");
  const [files, F] = useState([]);
  const [report, R] = useState(null);
  const [error, E] = useState("");
  const [success, S] = useState("");
  const [busy, B] = useState(false);
  const [progress, G] = useState(0);
  const [filter, Q] = useState("");
  const [kind, K] = useState("all");
  const [preview, V] = useState(null);
  const [loading, L] = useState(true);

  // Folder states
  const [selectedFolder, setSelectedFolder] =
    useState(null);

  const [folderSearch, setFolderSearch] =
    useState("");

  const [dataLoading, setDataLoading] =
    useState(false);

  const googleButton = useRef(null);
  const input = useRef(null);
  const uploadLock = useRef(false);
  const requestId = useRef(0);
  const googleInitialized = useRef(false);

  // ==========================================
  // INITIALIZE APPLICATION
  // ==========================================

  useEffect(() => {
    async function initialize() {
      try {
        const configuration = await api("/config");

        C(configuration);

        try {
          const currentUser = await api("/me");

          U(currentUser);
        } catch {
          U(null);
        }
      } catch (err) {
        E(err.message);
      } finally {
        L(false);
      }
    }

    initialize();
  }, []);

  // ==========================================
  // GOOGLE LOGIN
  // ==========================================

  useEffect(() => {
    if (user || !config || loading) return;

    if (!config.clientId) {
      E("Google Client ID is missing.");
      return;
    }

    const timer = setInterval(() => {
      if (
        !window.google?.accounts?.id ||
        !googleButton.current
      ) {
        return;
      }

      clearInterval(timer);

      if (!googleInitialized.current) {
        window.google.accounts.id.initialize({
          client_id: config.clientId,

          callback: async ({ credential }) => {
            try {
              const loggedInUser = await api("/login", {
                method: "POST",

                headers: {
                  "Content-Type": "application/json",
                },

                body: JSON.stringify({
                  credential,
                }),
              });

              U(loggedInUser);
              E("");
              S("Login successful!");
              P("home");
            } catch (err) {
              E(err.message);
            }
          },
        });

        googleInitialized.current = true;
      }

      googleButton.current.innerHTML = "";

      window.google.accounts.id.renderButton(
        googleButton.current,
        {
          theme: "outline",
          size: "large",
          text: "continue_with",
        }
      );
    }, 200);

    const timeout = setTimeout(() => {
      clearInterval(timer);

      if (!window.google?.accounts?.id) {
        E("Google Sign-In could not load.");
      }
    }, 15000);

    return () => {
      clearInterval(timer);
      clearTimeout(timeout);
    };
  }, [user, config, loading]);

  // ==========================================
  // PAGE NAVIGATION
  // ==========================================

  function navigate(nextPage) {
    requestId.current++;

    P(nextPage);
    E("");
    S("");
    Q("");
    K("all");
    V(null);
    F([]);
    setDataLoading(false);

    setSelectedFolder(null);
    setFolderSearch("");
  }

  // ==========================================
  // REFRESH DATA
  // ==========================================

  async function refresh() {
    if (!user) return;

    const currentRequest = ++requestId.current;

    setDataLoading(true);

    try {
      if (
        page === "gallery" ||
        page === "mine" ||
        page === "folders"
      ) {
        const data = await api(
          "/files" +
          (page === "mine" ? "?mine=1" : "")
        );

        if (currentRequest === requestId.current) {
          F(Array.isArray(data) ? data : []);
        }
      }

      if (page === "admin" && user.admin) {
        const data = await api("/admin");

        if (currentRequest === requestId.current) {
          R(data);
        }
      }
    } catch (err) {
      if (currentRequest === requestId.current) {
        E(err.message);
      }
    } finally {
      if (currentRequest === requestId.current) {
        setDataLoading(false);
      }
    }
  }

  useEffect(() => {
    refresh();

    return () => {
      requestId.current++;
    };
  }, [page, user]);

  // ==========================================
  // CLOSE PREVIEW WITH ESCAPE
  // ==========================================

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        V(null);
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, []);

  // ==========================================
  // UPLOAD FILES
  // ==========================================

  async function send(list) {
    if (
      uploadLock.current ||
      !list.length ||
      !user
    ) {
      return;
    }

    uploadLock.current = true;

    B(true);
    E("");
    S("");
    G(0);

    let completed = 0;
    let uploaded = 0;

    const failed = [];

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "video/mp4",
      "video/webm",
      "video/quicktime",
      "application/pdf",
    ];

    try {
      for (const file of list) {
        try {
          if (!allowedTypes.includes(file.type)) {
            throw new Error(
              "Unsupported file type"
            );
          }

          const maxMB = Number(config?.maxMB);

          if (
            Number.isFinite(maxMB) &&
            maxMB > 0 &&
            file.size > maxMB * 1024 * 1024
          ) {
            throw new Error(
              `File exceeds ${maxMB} MB limit`
            );
          }

          await new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();

            xhr.open("POST", "/api/files");

            xhr.upload.onprogress = (event) => {
              if (event.lengthComputable) {
                const percent = Math.round(
                  (
                    (
                      completed +
                      event.loaded / event.total
                    ) / list.length
                  ) * 100
                );

                G(percent);
              }
            };

            xhr.onload = () => {
              if (
                xhr.status >= 200 &&
                xhr.status < 300
              ) {
                resolve();
                return;
              }

              let message =
                `Upload failed: ${xhr.status}`;

              try {
                const data = JSON.parse(
                  xhr.responseText
                );

                message =
                  data.error ||
                  data.message ||
                  message;
              } catch {
                // Default error message
              }

              reject(new Error(message));
            };

            xhr.onerror = () => {
              reject(new Error("Network error"));
            };

            xhr.onabort = () => {
              reject(
                new Error("Upload cancelled")
              );
            };

            xhr.ontimeout = () => {
              reject(
                new Error("Upload timed out")
              );
            };

            const formData = new FormData();

            formData.append("file", file);

            xhr.send(formData);
          });

          uploaded++;
        } catch (err) {
          failed.push(
            `${file.name}: ${err.message}`
          );
        } finally {
          completed++;

          G(
            Math.round(
              (completed / list.length) * 100
            )
          );
        }
      }

      if (uploaded > 0) {
        S(
          `${uploaded} file(s) uploaded successfully.`
        );
      }

      if (failed.length > 0) {
        E(failed.join(" | "));
      }
    } finally {
      B(false);
      uploadLock.current = false;
    }
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  async function logout() {
    if (busy) {
      E("Please wait for the upload to finish.");
      return;
    }

    try {
      await api("/logout", {
        method: "POST",
      });

      window.google?.accounts?.id
        ?.disableAutoSelect();

      requestId.current++;

      U(null);
      P("home");
      F([]);
      R(null);
      V(null);
      E("");
      S("");
      G(0);
      Q("");
      K("all");

      setSelectedFolder(null);
      setFolderSearch("");
      setDataLoading(false);
    } catch (err) {
      E(err.message);
    }
  }

  // ==========================================
  // ADMIN DELETE FILE
  // ==========================================

  async function deleteFile(file) {
    if (!user?.admin) return;

    if (
      !window.confirm(
        "Move this file to Drive trash?"
      )
    ) {
      return;
    }

    try {
      await api(
        "/files/" + encodeURIComponent(file._id),
        {
          method: "DELETE",
        }
      );

      S("File deleted successfully.");
      E("");

      V(null);

      await refresh();
    } catch (err) {
      E(err.message);
    }
  }

  // ==========================================
  // PERSON-WISE FOLDERS
  // ==========================================

  const folderMap = new Map();

  files.forEach((file) => {
    // Stable uploader ID is required from backend
    const folderId =
      file.owner ||
      `unknown-${file._id}`;

    if (!folderMap.has(folderId)) {
      folderMap.set(folderId, {
        id: folderId,
        name:
          file.uploader ||
          "Unknown uploader",

        files: [],
      });
    }

    folderMap.get(folderId).files.push(file);
  });

  const folders = Array.from(
    folderMap.values()
  ).sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  // Search person by name

  const visibleFolders = folders.filter(
    (folder) =>
      folder.name
        .toLowerCase()
        .includes(
          folderSearch.toLowerCase().trim()
        )
  );

  // Current opened folder

  const activeFolder = folders.find(
    (folder) =>
      folder.id === selectedFolder
  );

  // ==========================================
  // FILTER FILES
  // ==========================================

  function filterFiles(list) {
    return list.filter(
      (file) =>
        (file.name || "")
          .toLowerCase()
          .includes(
            filter.toLowerCase().trim()
          ) &&
        (
          kind === "all" ||
          (file.mime || "").startsWith(kind)
        )
    );
  }

  const shown = filterFiles(files);

  const folderFiles = filterFiles(
    activeFolder?.files || []
  );

  // ==========================================
  // FILE URL
  // ==========================================

  const url = (file) =>
    "/api/files/" +
    encodeURIComponent(file._id) +
    "/content";

  // ==========================================
  // FORMAT FILE SIZE
  // ==========================================

  function formatSize(bytes) {
    const size = Number(bytes);

    if (!Number.isFinite(size) || size < 0) {
      return "";
    }

    if (size === 0) return "0 B";

    if (size < 1024) {
      return `${size} B`;
    }

    if (size < 1024 * 1024) {
      return `${(size / 1024).toFixed(1)} KB`;
    }

    if (size < 1024 * 1024 * 1024) {
      return `${(
        size / (1024 * 1024)
      ).toFixed(1)} MB`;
    }

    return `${(
      size / (1024 * 1024 * 1024)
    ).toFixed(2)} GB`;
  }

  // ==========================================
  // REUSABLE FILE CARD
  // ==========================================

  function renderFile(file) {
    return (
      <article key={file._id}>

        <button
          className="thumb"
          onClick={() => V(file)}
          aria-label={`Preview ${file.name}`}
        >
          {file.mime?.startsWith("image") ? (
            <img
              loading="lazy"
              src={url(file)}
              alt={file.name}
            />
          ) : file.mime?.startsWith("video") ? (
            <>
              <video
                preload="metadata"
                src={url(file)}
              />

              <span className="video-play">
                <Play size={20} fill="white" />
              </span>
            </>
          ) : (
            <FileText size={48} />
          )}
        </button>

        <strong className="file-name">
          {file.name}
        </strong>

        <small>
          {file.uploader || "Unknown uploader"}
        </small>

        <small>
          {formatSize(file.size)}
        </small>

        {file.createdAt && (
          <small>
            {new Date(
              file.createdAt
            ).toLocaleDateString("en-IN")}
          </small>
        )}

        <div className="file-actions">

          <a href={url(file) + "?download=1"}>
            <Download size={16} />
            Download
          </a>

          {user?.admin && (
            <button
              className="delete-file"
              aria-label={`Delete ${file.name}`}
              onClick={() => deleteFile(file)}
            >
              <Trash2 size={16} />
            </button>
          )}

        </div>

      </article>
    );
  }

  // ==========================================
  // REUSABLE FILE TOOLBAR
  // ==========================================

  function renderToolbar() {
    return (
      <div className="toolbar">

        <input
          placeholder="Search files"
          value={filter}
          onChange={(event) =>
            Q(event.target.value)
          }
        />

        <select
          value={kind}
          onChange={(event) =>
            K(event.target.value)
          }
        >
          <option value="all">
            All files
          </option>

          <option value="image">
            Photos
          </option>

          <option value="video">
            Videos
          </option>

          <option value="application">
            Documents
          </option>
        </select>

        <button
          onClick={() => navigate("upload")}
          disabled={busy}
        >
          <Upload size={16} />
          Upload
        </button>

        <button
          onClick={refresh}
          disabled={dataLoading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>

      </div>
    );
  }

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <>

      {/* HEADER */}

      <header>

        <button
          className="brand"
          onClick={() => navigate("home")}
          disabled={busy}
        >
          <Camera />
          Ansuman Memories Gallery
        </button>

        {user && (
          <nav>

            <button
              className={
                page === "home" ? "nav-active" : ""
              }
              onClick={() => navigate("home")}
              disabled={busy}
            >
              Home
            </button>

            <button
              className={
                page === "gallery" ? "nav-active" : ""
              }
              onClick={() => navigate("gallery")}
              disabled={busy}
            >
              Gallery
            </button>

            <button
              className={
                page === "mine" ? "nav-active" : ""
              }
              onClick={() => navigate("mine")}
              disabled={busy}
            >
              My uploads
            </button>

            <button
              className={
                page === "upload" ? "nav-active" : ""
              }
              onClick={() => navigate("upload")}
              disabled={busy}
            >
              Upload
            </button>

            {/* NEW FILES BUTTON */}

            <button
              className={
                page === "folders" ? "nav-active" : ""
              }
              onClick={() => navigate("folders")}
              disabled={busy}
            >
              <Folder size={16} />
              Files
            </button>

            {/* ADMIN ONLY */}

            {user.admin && (
              <button
                className={
                  page === "admin" ? "nav-active" : ""
                }
                onClick={() => navigate("admin")}
                disabled={busy}
              >
                <ShieldCheck size={16} />
                Admin
              </button>
            )}

            <button
              onClick={logout}
              disabled={busy}
            >
              <LogOut size={16} />
              Sign out
            </button>

          </nav>
        )}

      </header>

      <main>

        {/* HERO SECTION */}

        <section className="hero">

          <span>
            ✦ &nbsp; CAPTURE · UPLOAD · SHARE &nbsp; ✦
          </span>

          <h1>Ansuman Memories, together.</h1>

          <p>
            A private space for every beautiful moment.
          </p>

          {user && (
            <small>Welcome, {user.name}</small>
          )}

        </section>

        {/* ERROR MESSAGE */}

        {error && (
          <div role="alert" className="error">

            {error}

            <button onClick={() => E("")}>
              Dismiss
            </button>

          </div>
        )}

        {/* SUCCESS MESSAGE */}

        {success && (
          <div role="status" className="success">

            {success}

            <button onClick={() => S("")}>
              Dismiss
            </button>

          </div>
        )}

        {loading ? (

          <section className="panel">

            <h2>Loading Ansuman Memories Gallery...</h2>

            <p>Please wait.</p>

          </section>

        ) : !user ? (

          /* LOGIN PAGE */

          <section className="panel login">

            <ShieldCheck />

            <h2>Sign in to your gallery</h2>

            <p>
              Sign in with an approved Google account
              to access this space.
            </p>

            <div ref={googleButton} />

          </section>

        ) : page === "home" ? (

          /* HOME PAGE */

          <>

            <button
              className="panel action"
              onClick={() => navigate("gallery")}
            >
              <Images />

              <div>
                <h2>View Gallery</h2>

                <p>
                  Browse all the beautiful moments
                  shared here.
                </p>
              </div>

            </button>

            <button
              className="panel action orange"
              onClick={() => navigate("upload")}
            >
              <Upload />

              <div>
                <h2>Add Your Photos & Videos</h2>

                <p>
                  Upload original files to our
                  Google Drive.
                </p>
              </div>

            </button>

            {/* NEW HOME FOLDER OPTION */}

            <button
              className="panel action"
              onClick={() => navigate("folders")}
            >
              <FolderOpen />

              <div>

                <h2>Browse Files</h2>

                <p>
                  Explore photos, videos and documents
                  organised by uploader.
                </p>

              </div>

            </button>

            <section className="panel">

              <h3>How to share</h3>

              <p>
                Sign in, select your files, upload
                and view them in the gallery.
              </p>

            </section>

          </>

        ) : page === "upload" ? (

          /* UPLOAD PAGE */

          <section className="panel">

            <h2>Upload memories</h2>

            <div
              className="drop"
              onDragOver={(event) =>
                event.preventDefault()
              }
              onDrop={(event) => {
                event.preventDefault();

                if (!busy) {
                  send([
                    ...event.dataTransfer.files,
                  ]);
                }
              }}
            >

              <Upload size={40} />

              <p>
                Drag files here or choose files
              </p>

              <input
                ref={input}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,application/pdf"
                onChange={(event) => {
                  send([...event.target.files]);

                  event.target.value = "";
                }}
                disabled={busy}
              />

              <p>
                Maximum{" "}
                {config?.maxMB
                  ? `${config.maxMB} MB`
                  : "server-configured size"}{" "}
                per file
              </p>

              <p>
                JPG, PNG, WEBP, GIF, MP4,
                WEBM, MOV and PDF
              </p>

            </div>

            <progress
              max="100"
              value={progress}
            />

            <p>
              {busy
                ? "Uploading / processing..."
                : "Upload progress"}{" "}
              {progress}%
            </p>

            <button
              onClick={() => navigate("mine")}
              disabled={busy}
            >
              View my uploads
            </button>

          </section>

        ) : page === "folders" ? (

          /* PERSON-WISE FILES PAGE */

          <section className="panel wide">

            {!selectedFolder ? (

              <>

                <div className="folder-header">

                  <div>

                    <h2>
                      <FolderOpen size={24} />
                      Uploaded Files
                    </h2>

                    <p>
                      Browse files by person
                    </p>

                  </div>

                  <button
                    onClick={refresh}
                    disabled={dataLoading}
                  >
                    <RefreshCw size={16} />
                    Refresh
                  </button>

                </div>

                {/* FOLDER SEARCH */}

                <div className="folder-toolbar">

                  <input
                    type="search"
                    placeholder="Search person name..."
                    value={folderSearch}
                    onChange={(event) =>
                      setFolderSearch(
                        event.target.value
                      )
                    }
                  />

                  <span className="folder-total">
                    {folders.length} folders ·{" "}
                    {files.length} files
                  </span>

                </div>

                {/* FOLDER GRID */}

                {dataLoading ? (

                  <p>Loading folders...</p>

                ) : (

                  <div className="folder-grid">

                    {visibleFolders.map((folder) => (

                      <button
                        key={folder.id}
                        className="folder-card"
                        onClick={() => {
                          setSelectedFolder(folder.id);
                          Q("");
                          K("all");
                        }}
                      >

                        <div className="folder-icon">

                          <svg
                            viewBox="0 0 90 65"
                            width="85"
                            height="65"
                            aria-hidden="true"
                          >
                            <path
                              d="M5 12 Q5 6 12 6 H34 L45 17 H79 Q86 17 86 24 V54 Q86 60 79 60 H12 Q5 60 5 53Z"
                              fill="#dca43b"
                            />

                            <rect
                              x="5"
                              y="24"
                              width="81"
                              height="36"
                              rx="6"
                              fill="#f5cf70"
                            />
                          </svg>

                        </div>

                        <h3>{folder.name}</h3>

                        <p>
                          {folder.files.length}{" "}
                          {folder.files.length === 1
                            ? "file"
                            : "files"}
                        </p>

                        <span className="view-folder">
                          View folder
                          <ChevronRight size={16} />
                        </span>

                      </button>

                    ))}

                    {!visibleFolders.length && (
                      <p>No folders found.</p>
                    )}

                  </div>

                )}

              </>

            ) : (

              /* OPENED PERSON FOLDER */

              <>

                <button
                  className="back-folder"
                  onClick={() => {
                    setSelectedFolder(null);
                    Q("");
                    K("all");
                  }}
                >
                  <ArrowLeft size={18} />
                  Back to folders
                </button>

                <div className="opened-folder">

                  <FolderOpen size={48} />

                  <div>

                    <h2>
                      {activeFolder?.name || "Folder"}
                    </h2>

                    <p>
                      {activeFolder?.files.length || 0}
                      {" "}files
                    </p>

                  </div>

                </div>

                {renderToolbar()}

                {dataLoading ? (

                  <p>Loading files...</p>

                ) : (

                  <>

                    <div className="gallery">

                      {folderFiles.map(renderFile)}

                    </div>

                    {!folderFiles.length && (
                      <p>No files to show.</p>
                    )}

                  </>

                )}

              </>

            )}

          </section>

        ) : page === "admin" && user.admin ? (

          /* ADMIN DASHBOARD */

          <section className="panel wide">

            <div className="folder-header">

              <h2>Admin dashboard</h2>

              <button onClick={refresh}>
                <RefreshCw size={16} />
                Refresh
              </button>

            </div>

            <p>
              {report?.users?.length || 0} users ·{" "}
              {report?.files?.length || 0} recent uploads
            </p>

            <h3>Upload history</h3>

            <div className="table">

              <table>

                <thead>
                  <tr>
                    <th>File</th>
                    <th>Gmail</th>
                    <th>Uploaded</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>

                  {report?.files?.map((file) => (

                    <tr key={file._id}>

                      <td>{file.name}</td>

                      <td>{file.email}</td>

                      <td>
                        {new Date(
                          file.createdAt
                        ).toLocaleString()}
                      </td>

                      <td>

                        <button
                          aria-label="Delete file"
                          onClick={() =>
                            deleteFile(file)
                          }
                        >
                          <Trash2 size={16} />
                        </button>

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            <h3>Users</h3>

            {report?.users?.map((account) => (

              <p key={account._id}>

                {account.name} · {account.email} ·{" "}

                {new Date(
                  account.lastLogin
                ).toLocaleString()}

              </p>

            ))}

          </section>

        ) : (

          /* GALLERY AND MY UPLOADS */

          <section className="panel wide">

            <h2>
              {page === "mine"
                ? "My uploads"
                : "Shared gallery"}
            </h2>

            {renderToolbar()}

            {dataLoading ? (

              <p>Loading files...</p>

            ) : (

              <>

                <div className="gallery">

                  {shown.map(renderFile)}

                </div>

                {!shown.length && (
                  <p>No files to show.</p>
                )}

              </>

            )}

          </section>

        )}

        {/* PRIVACY SECTION */}

        <section className="privacy">

          <ShieldCheck />

          <div>

            <strong>Privacy & security</strong>

            <p>
              Only files you choose to upload are stored.
              Authorized users can view and download
              shared files. Admins can see uploader
              emails and remove uploads.
            </p>

          </div>

        </section>

      </main>

      {/* FOOTER */}

      <footer>
        Ansuman Memories Gallery · Private shared memories
      </footer>

      {/* FILE PREVIEW */}

      {preview && (

        <div
          className="overlay"
          role="dialog"
          aria-modal="true"
          aria-label="File preview"
          onClick={() => V(null)}
        >

          <button
            className="close"
            aria-label="Close"
            onClick={() => V(null)}
          >
            <X />
          </button>

          <div
            className="preview-content"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            {preview.mime?.startsWith("image") ? (

              <img
                src={url(preview)}
                alt={preview.name}
              />

            ) : preview.mime?.startsWith("video") ? (

              <video
                controls
                autoPlay
                playsInline
                src={url(preview)}
              />

            ) : (

              <FileText size={64} />

            )}

            <div className="preview-info">

              <p>{preview.name}</p>

              <a
                href={
                  url(preview) + "?download=1"
                }
              >
                <Download size={18} />
                Download
              </a>

            </div>

          </div>

        </div>

      )}

    </>
  );
}

createRoot(
  document.getElementById("root")
).render(<App />);
