-- Dữ liệu ban đầu: chép từ data/noidung.json.
-- Chạy SAU file 1-cai-dat.sql. Nếu Supabase đã có nội dung thì lệnh này không ghi đè.
-- Muốn nạp lại từ đầu (mất nội dung đang có): đổi "do nothing" thành
--   do update set data = excluded.data, capnhat = now()
insert into public.noidung (id, data) values (1, $noidung${
  "phienban": 3,
  "capnhat": "2026-12-21",
  "caidat": {
    "tieudetab": "Hành trình chuyển đổi số USSH 2020–2030",
    "mauchinh": "#00689D",
    "maunhan": "#F5B800",
    "maunen": "#04223f",
    "hieuung": true,
    "sotrang": true,
    "nutquantri": true,
    "thanhnam": {
      "bat": true,
      "tu": 2020,
      "den": 2030,
      "hientai": 2025
    },
    "tuchay": {
      "bat": false,
      "tudong": false,
      "giay": 10,
      "lap": true
    },
    "ghichu": {
      "bat": true
    },
    "qr": {
      "bat": false,
      "url": "",
      "chuthich": "Quét để xem lại trên điện thoại"
    }
  },
  "trang": [
    {
      "id": "t119f6e",
      "kieu": "bia",
      "bat": true,
      "ten": "Bìa",
      "moc": "",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/campus.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 80,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "Giới thiệu: nhìn lại 5 năm chuyển đổi số và kế hoạch đến 2030.",
      "sukien": "Hội nghị viên chức, người lao động",
      "tieude1": "Hành trình",
      "tieude2": "chuyển đổi số",
      "phude": "Trường Đại học Khoa học Xã hội và Nhân văn, ĐHQG-HCM\nNhìn lại 2020–2025 · Hướng tới 2030",
      "hienlogo": true
    },
    {
      "id": "t5953e7",
      "kieu": "nam",
      "bat": true,
      "ten": "Năm 2020",
      "moc": "2020",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/campus.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 85,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2020",
      "nhan": "Đặt nền hạ tầng",
      "tieude": "Chuẩn bị “đường ray” cho mọi hệ thống số",
      "sohangmuc": "",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "10/2020",
          "noidung": "Phòng máy chủ tại cơ sở Linh Xuân đi vào vận hành"
        },
        {
          "nhan": "2019–2021",
          "noidung": "Nâng cấp máy chủ, lưu trữ, mạng và bảo mật"
        },
        {
          "nhan": "Hạ tầng",
          "noidung": "Hệ thống quản lý mạng, sao lưu, ảo hóa"
        }
      ]
    },
    {
      "id": "t2eb2ff",
      "kieu": "nam",
      "bat": true,
      "ten": "Năm 2021",
      "moc": "2021",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/laptop.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 85,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2021",
      "nhan": "Định hướng",
      "tieude": "Chuyển đổi số trở thành chủ trương của Nhà trường",
      "sohangmuc": "",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "07/05/2021",
          "noidung": "Đảng ủy Trường ban hành Nghị quyết 07-NQ/ĐU về chuyển đổi số"
        },
        {
          "nhan": "09/2021",
          "noidung": "Hội đồng đánh giá luận văn, luận án trực tuyến"
        },
        {
          "nhan": "11/2021",
          "noidung": "Đào tạo trực tuyến kết hợp truyền thống"
        },
        {
          "nhan": "2021–2022",
          "noidung": "Hệ thống học tập trực tuyến LMS đưa vào sử dụng"
        }
      ]
    },
    {
      "id": "tdc77a4",
      "kieu": "nam",
      "bat": true,
      "ten": "Năm 2022",
      "moc": "2022",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/green.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 85,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2022",
      "nhan": "Đề án chuyển đổi số",
      "tieude": "Bắt đầu số hóa công tác quản trị",
      "sohangmuc": "13",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "04/01/2022",
          "noidung": "Phê duyệt Đề án chuyển đổi số trong công tác quản trị giai đoạn 2021–2025"
        },
        {
          "nhan": "Đào tạo",
          "noidung": "Đăng ký môn học, thời khóa biểu, quản lý tuyển sinh"
        },
        {
          "nhan": "Hành chính",
          "noidung": "Công văn, lịch công tác, phòng họp, kiểm phiếu"
        },
        {
          "nhan": "Tài chính",
          "noidung": "Quản lý học phí, gạch nợ liên kết ngân hàng"
        }
      ]
    },
    {
      "id": "t091a34",
      "kieu": "nam",
      "bat": true,
      "ten": "Năm 2023",
      "moc": "2023",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/reading.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 85,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2023",
      "nhan": "Mở rộng",
      "tieude": "Dữ liệu được chuẩn hóa, website về chung một nhà",
      "sohangmuc": "35",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "Hạ tầng",
          "noidung": "Tường lửa bảo vệ hệ thống; website các đơn vị chuyển về máy chủ của Trường"
        },
        {
          "nhan": "Dữ liệu",
          "noidung": "Chuẩn hóa dữ liệu sinh viên; đồng bộ dữ liệu với ĐHQG-HCM"
        },
        {
          "nhan": "Người học",
          "noidung": "Khảo sát trực tuyến, chatbot giai đoạn 1, ứng dụng di động"
        },
        {
          "nhan": "Đào tạo",
          "noidung": "Lịch thi, phòng học, thời khóa biểu cho sinh viên"
        }
      ]
    },
    {
      "id": "t5350cd",
      "kieu": "nam",
      "bat": true,
      "ten": "Năm 2024",
      "moc": "2024",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/grad.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 85,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2024",
      "nhan": "Tăng tốc",
      "tieude": "Dịch vụ số đến tay người học và viên chức",
      "sohangmuc": "60",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "01/2024",
          "noidung": "Ra mắt ứng dụng USSH-VNUHCM, có thẻ điện tử"
        },
        {
          "nhan": "Văn bằng",
          "noidung": "Tra cứu văn bằng, chứng chỉ trực tuyến"
        },
        {
          "nhan": "Hành chính",
          "noidung": "Ký số trên ứng dụng, lịch công tác toàn trường, thanh toán mã QR"
        },
        {
          "nhan": "Quản trị",
          "noidung": "Dữ liệu dùng chung, quản lý Đảng viên, đánh giá viên chức, xét tốt nghiệp"
        }
      ]
    },
    {
      "id": "tf27835",
      "kieu": "nam",
      "bat": true,
      "ten": "Năm 2025",
      "moc": "2025",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/crowd.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 85,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2025",
      "nhan": "Hoàn thiện",
      "tieude": "Khép lại giai đoạn 1, chuẩn bị giai đoạn mới",
      "sohangmuc": "27",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "04/2025",
          "noidung": "Chương trình đột phá khoa học công nghệ, đổi mới sáng tạo và chuyển đổi số"
        },
        {
          "nhan": "Tuyển sinh",
          "noidung": "Tuyển sinh đại học nhiều phân hệ, tuyển sinh và quản lý sau đại học"
        },
        {
          "nhan": "Dữ liệu",
          "noidung": "Số hóa văn bằng, chứng chỉ; sao lưu dữ liệu trên đám mây"
        },
        {
          "nhan": "Con người",
          "noidung": "Bình dân học vụ số, tập huấn AI; 610 người góp ý cho giai đoạn mới"
        }
      ]
    },
    {
      "id": "te6b5c4",
      "kieu": "chiso",
      "bat": true,
      "ten": "Kết quả 2020–2025",
      "moc": "2025",
      "giay": 0,
      "nen": {
        "kieu": "gradient",
        "anh": "",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 0,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nhan": "Kết quả 2020–2025",
      "tieude": "Những con số của *5 năm*",
      "nhom": "ketqua",
      "toida": 8,
      "hienphanhe": false
    },
    {
      "id": "tc307ab",
      "kieu": "hethong",
      "bat": true,
      "ten": "Hệ thống đang vận hành",
      "moc": "2025",
      "giay": 0,
      "nen": {
        "kieu": "gradient",
        "anh": "",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 0,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nhan": "Hệ thống số của Trường",
      "tieude": "*32* hệ thống đang vận hành",
      "chuthich": "Các hệ thống tiếp tục được nâng cấp, hoàn thiện trong giai đoạn 2026–2030.",
      "nhomht": [
        {
          "ten": "Đào tạo",
          "mau": "#2aa3e0",
          "ds": [
            "Tuyển sinh đại học",
            "Quản lý đào tạo đại học",
            "Tuyển sinh sau đại học",
            "Quản lý đào tạo sau đại học",
            "Tra cứu điểm, chứng chỉ",
            "Đăng ký thi tiếng Anh 6 bậc"
          ]
        },
        {
          "ten": "Người học",
          "mau": "#2fbf71",
          "ds": [
            "Quản lý sinh viên",
            "Quản lý sinh viên mới",
            "Đăng ký lễ tốt nghiệp",
            "Khảo sát trực tuyến"
          ]
        },
        {
          "ten": "Hành chính",
          "mau": "#f39c12",
          "ds": [
            "Công văn đi, đến",
            "Quản lý phòng họp",
            "Lịch công tác",
            "Kết luận của Ban Giám hiệu",
            "Điểm danh cuộc họp"
          ]
        },
        {
          "ten": "Tổ chức – Đảng – Đoàn",
          "mau": "#e5484d",
          "ds": [
            "Thông tin cán bộ",
            "Đánh giá viên chức",
            "Quản lý Đảng viên",
            "Không gian văn hóa Hồ Chí Minh"
          ]
        },
        {
          "ten": "Tài chính",
          "mau": "#a970ff",
          "ds": [
            "Quản lý học phí",
            "Thu học phí trung tâm",
            "Lương, thuế, bảo hiểm",
            "Thù lao giảng dạy",
            "Giao nhận hồ sơ",
            "Kế toán",
            "Hóa đơn điện tử"
          ]
        },
        {
          "ten": "Dữ liệu và cơ sở vật chất",
          "mau": "#F5B800",
          "ds": [
            "Dữ liệu dùng chung, bảo đảm chất lượng",
            "Quản lý cây xanh GreenUNI"
          ]
        }
      ]
    },
    {
      "id": "tdfdb73",
      "kieu": "truocsau",
      "bat": false,
      "ten": "Trước và sau",
      "moc": "2025",
      "giay": 0,
      "nen": {
        "kieu": "gradient",
        "anh": "",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 0,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "Cần kiểm tra lại câu chữ cột \"Trước\" với các phòng ban trước khi bật trang này.",
      "nhan": "Thay đổi trong công việc hằng ngày",
      "tieude": "Trước và *sau* chuyển đổi số",
      "dong": [
        {
          "viec": "Xin giấy chứng nhận sinh viên",
          "truoc": "Nộp đơn giấy, chờ xử lý tại phòng",
          "sau": "Đăng ký trực tuyến"
        },
        {
          "viec": "Tra cứu văn bằng",
          "truoc": "Gửi công văn, chờ xác minh",
          "sau": "Tra cứu trực tuyến"
        },
        {
          "viec": "Ký văn bản",
          "truoc": "Trình ký bản giấy",
          "sau": "Ký số trên ứng dụng"
        },
        {
          "viec": "Đóng học phí",
          "truoc": "Nộp tại quầy",
          "sau": "Thanh toán bằng mã QR"
        }
      ]
    },
    {
      "id": "t47cb80",
      "kieu": "tiengnoi",
      "bat": false,
      "ten": "Tiếng nói người dùng",
      "moc": "2025",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/crowd.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 90,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "Thay bằng câu trích thật từ khảo sát trước khi bật trang này.",
      "nhan": "Tiếng nói người dùng",
      "tieude": "610 người đã góp ý",
      "trich": [
        {
          "noidung": "Điền câu trích từ khảo sát sinh viên.",
          "nguoi": "Sinh viên"
        },
        {
          "noidung": "Điền câu trích từ khảo sát giảng viên.",
          "nguoi": "Giảng viên"
        }
      ]
    },
    {
      "id": "t495bf2",
      "kieu": "kehoach",
      "bat": true,
      "ten": "Đề án 2026–2030",
      "moc": "2026",
      "giay": 0,
      "nen": {
        "kieu": "gradient",
        "anh": "",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 0,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nhan": "Giai đoạn 2026–2030",
      "tieude": "Đề án chuyển đổi số *2026–2030*",
      "mota": "Phê duyệt ngày 03/06/2026. Đi từ hạ tầng và dữ liệu nền đến dịch vụ số, AI và công nghệ chuyên sâu.",
      "cot": [
        {
          "nam": "2026",
          "uutien": "Ưu tiên 1",
          "ten": "Nền tảng",
          "muc": [
            "Phòng máy chủ, máy chủ AI, lưu trữ, sao lưu",
            "Mạng, tường lửa, Wi-Fi",
            "Website, ứng dụng cho đơn vị",
            "Tích hợp và kiến trúc dữ liệu"
          ]
        },
        {
          "nam": "2027",
          "uutien": "Ưu tiên 2",
          "ten": "Hoàn thiện nghiệp vụ",
          "muc": [
            "Không gian học tập tại Thư viện",
            "Giám sát an toàn thông tin tập trung",
            "Đào tạo sau đại học",
            "Hồ sơ học tập suốt đời, văn bằng số"
          ]
        },
        {
          "nam": "2028",
          "uutien": "Ưu tiên 3",
          "ten": "Khai thác dữ liệu",
          "muc": [
            "Kho dữ liệu dùng chung",
            "Chatbot tuyển sinh, trợ lý học tập",
            "Hệ thống đảm bảo chất lượng",
            "Quản trị nội bộ, tài chính, khảo thí"
          ]
        },
        {
          "nam": "2029",
          "uutien": "Ưu tiên 4",
          "ten": "AI và nhận diện",
          "muc": [
            "Nhận diện khuôn mặt ra vào",
            "Camera AI an ninh",
            "AI hỗ trợ học tập, đào tạo",
            "Cá nhân hóa lộ trình học"
          ]
        },
        {
          "nam": "2030",
          "uutien": "Ưu tiên 5",
          "ten": "Dự báo, chuyên sâu",
          "muc": [
            "Chương trình đào tạo về AI",
            "Dự báo nhu cầu đào tạo",
            "Điểm danh QR, RFID",
            "VR/AR tham quan, hiện vật"
          ]
        }
      ]
    },
    {
      "id": "t9585c9",
      "kieu": "chiso",
      "bat": true,
      "ten": "Mục tiêu 2030",
      "moc": "2030",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/future.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 93,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nhan": "Mục tiêu đến 2030",
      "tieude": "Quản trị số dựa trên *dữ liệu*",
      "nhom": "muctieu",
      "toida": 8,
      "hienphanhe": true
    },
    {
      "id": "td44382",
      "kieu": "camon",
      "bat": true,
      "ten": "Cảm ơn",
      "moc": "2030",
      "giay": 0,
      "nen": {
        "kieu": "gradient",
        "anh": "",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 0,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nhan": "Ghi nhận",
      "tieude": "Cảm ơn các đơn vị đã *đồng hành*",
      "ds": [
        "Ban Giám hiệu, Đảng ủy Trường",
        "Tổ Công nghệ thông tin và Dữ liệu, Trung tâm Tin học",
        "Các phòng, ban chức năng",
        "Các khoa, bộ môn, trung tâm",
        "Đoàn Thanh niên, Hội Sinh viên",
        "Đơn vị phát triển phần mềm đối tác"
      ]
    },
    {
      "id": "t832b19",
      "kieu": "ket",
      "bat": true,
      "ten": "Kết thúc",
      "moc": "2030",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/flag.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 80,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "tieude1": "Cùng xây dựng",
      "tieude2": "trường đại học số",
      "phude": "Hướng tới 70 năm thành lập Trường (1957–2027) và mục tiêu 2030.",
      "hienlogo70": true,
      "hienqr": true
    }
  ],
  "chiso": [
    {
      "nhom": "ketqua",
      "thutu": 1,
      "giatri": "32",
      "donvi": "",
      "ten": "hệ thống số đang vận hành",
      "ghichu": "Báo cáo tiến độ T9/2025"
    },
    {
      "nhom": "ketqua",
      "thutu": 2,
      "giatri": "120+",
      "donvi": "",
      "ten": "hạng mục CNTT được triển khai",
      "ghichu": "2022–2025"
    },
    {
      "nhom": "ketqua",
      "thutu": 3,
      "giatri": "70",
      "donvi": "",
      "ten": "website đơn vị trên hạ tầng của Trường",
      "ghichu": ""
    },
    {
      "nhom": "ketqua",
      "thutu": 4,
      "giatri": "45.000+",
      "donvi": "",
      "ten": "văn bằng tra cứu trực tuyến",
      "ghichu": "Cử nhân, thạc sĩ, cao đẳng"
    },
    {
      "nhom": "ketqua",
      "thutu": 5,
      "giatri": "11.768",
      "donvi": "",
      "ten": "môn học được mở trên LMS",
      "ghichu": "2021–2022 đến 9/2024"
    },
    {
      "nhom": "ketqua",
      "thutu": 6,
      "giatri": "40.274",
      "donvi": "",
      "ten": "lượt sinh viên học trên LMS",
      "ghichu": "2021–2022 đến 9/2024"
    },
    {
      "nhom": "ketqua",
      "thutu": 7,
      "giatri": "18",
      "donvi": "",
      "ten": "quy trình nghiệp vụ được số hóa",
      "ghichu": ""
    },
    {
      "nhom": "ketqua",
      "thutu": 8,
      "giatri": "610",
      "donvi": "",
      "ten": "người góp ý cho giai đoạn mới",
      "ghichu": "429 sinh viên, 181 giảng viên"
    },
    {
      "nhom": "muctieu",
      "thutu": 1,
      "giatri": "60",
      "donvi": "",
      "ten": "KPI có đơn vị chịu trách nhiệm",
      "ghichu": ""
    },
    {
      "nhom": "muctieu",
      "thutu": 2,
      "giatri": "25",
      "donvi": "",
      "ten": "quy trình có cam kết thời gian xử lý",
      "ghichu": ""
    },
    {
      "nhom": "muctieu",
      "thutu": 3,
      "giatri": "25",
      "donvi": "",
      "ten": "bộ dữ liệu dùng chung",
      "ghichu": ""
    },
    {
      "nhom": "muctieu",
      "thutu": 4,
      "giatri": "80",
      "donvi": "%",
      "ten": "báo cáo lấy trực tiếp từ hệ thống",
      "ghichu": ""
    }
  ]
}$noidung$::jsonb)
on conflict (id) do nothing;
