import React, { useCallback, useRef, useState, useEffect } from "react";
import * as tf from "@tensorflow/tfjs";
import "@tensorflow/tfjs-backend-webgl"; // set backend to webgl
import Webcam from "react-webcam";
import { renderBoxes, Colors } from "../utils/renderBox";
import labels from "../utils/labels.json";
import LinearWithValueLabel from "./LinearWithValueLabel";
import Dialog from "@mui/material/Dialog";
import SearchResult from "./SearchResult"; // SearchResult 컴포넌트 경로에 맞게 수정해야합니다.
import Button from '@mui/material/Button';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import ClassBar from "./ClassBar";
import "../style/Main.css";
import { Box, Slider } from "@mui/material";
import SettingsIcon from '@mui/icons-material/Settings';
import { CameraAlt, InsertPhoto } from "@mui/icons-material";

// import { useNavigate } from "react-router-dom";
// import { Directions } from "@mui/icons-material";


const Main = () => {

    // ----------------------------------------------------------------------------------------
    const [loading, setLoading] = useState({ loading: true, progress: 0 }); // loading state
    const [model, setModel] = useState({
        net: null,
        inputShape: [1, 0, 0, 3],
    }); // init model & input shape


    // references
    // const imageRef = useRef(null);
    // const cameraRef = useRef(null);
    const canvasRef = useRef(null);
    const [dict, setDict] = useState({});
    const [myDict, setMyDict] = useState({});
    const [settingVisible, setSettingVisible] = useState(false);
    const [scoreThreshold, setScoreThreshold] = useState(0.8);
    // const inputForm = useRef();


    // preprocess function
    const numClass = labels.length;
    const colors = new Colors();

    // model configs
    const modelName = "yolov8n";

    useEffect(() => {
        const loadModel = async () => {
            try {
                const currentPath = window.location.href.replace('/main', ''); // main 컴포넌트에서 json 파일 가져오기 위해 replace
                const yolov8 = await tf.loadGraphModel(
                    `${currentPath}/${modelName}_web_model/model.json`,
                    {
                        onProgress: (fractions) => {
                            setLoading({ loading: true, progress: fractions });
                        },
                    }
                );

                const dummyInput = tf.randomUniform(yolov8.inputs[0].shape, 0, 1, "float32");
                const warmupResults = yolov8.execute(dummyInput);
                setLoading({ loading: false, progress: 1 });

                setModel({
                    net: yolov8,
                    inputShape: yolov8.inputs[0].shape,
                    outputShape: warmupResults.shape,
                });

                tf.dispose([warmupResults, dummyInput]);
            } catch (error) {
                console.error("모델 로드 중 오류 발생:", error);
                setLoading({ loading: false, progress: 0 });
            }
        };

        // 모델이 아직 로드되지 않았을 때 재귀로 모델을 로드
        if (!model.net) {
            tf.ready().then(loadModel);
        }
    }, [model.net]);

    useEffect(() => {
        // Update myDict based on the original dict
        for (const key in dict) {
            const value = dict[key];
            if (key in myDict) {
                if (parseFloat((value.score * 100).toFixed(1)) > myDict[key].score) {
                    setMyDict((prevDict) => ({
                        ...prevDict,
                        [key]: {
                            ...prevDict[key], // Preserve other properties
                            score: parseFloat((value.score * 100).toFixed(1)),
                            color: value.color, // Update the color as well
                        },
                    }));
                }
            } else {
                if (key !== '' && value !== undefined) {
                    setMyDict((prevDict) => ({
                        ...prevDict,
                        [key]: {
                            score: parseFloat((value.score * 100).toFixed(1)),
                            color: value.color, // Set the color for new keys
                        },
                    }));
                }
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dict]);

    // ----------------------------------------------------------------------------------------

    // 이미지 전처리 함수 
    // 모델로 전달되기 전에 이미지 전처리 단계
    const preprocess = (source, modelWidth, modelHeight) => {
        let xRatio, yRatio; // 바운딩 박스 비율

        const input = tf.tidy(() => {
            const img = tf.browser.fromPixels(source);

            // 이미지를 사각형으로 패딩 => [n, m] to [n, n], n > m
            const [h, w] = img.shape.slice(0, 2); // 너비와 높이 추출
            const maxSize = Math.max(w, h);
            const imgPadded = img.pad([
                [0, maxSize - h], // padding y [아래쪽으로만]
                [0, maxSize - w], // padding x [오른쪽으로만]
                [0, 0],
            ]);

            xRatio = maxSize / w;
            yRatio = maxSize / h;

            return tf.image
                .resizeBilinear(imgPadded, [modelWidth, modelHeight]) // 프레임 resize
                .div(255.0) // 정규화
                .expandDims(0); // add batch
        });

        return [input, xRatio, yRatio];
    };

    // 이미지 탐지 함수
    const detectFrame = async (source, model, canvasRef, callback = () => { }) => {

        // 모델의 폭과 너비를 가져오기
        const [modelHeight, modelWidth] = model.inputShape.slice(1, 3);

        // start scoping tf engine
        tf.engine().startScope();

        const [input, xRatio, yRatio] = preprocess(source, modelWidth, modelHeight); // 이미지 전처리 (모델 크기에 맞게 이미지 리사이즈)
        const res = model.net.execute(input); // 모델 실행
        const transRes = tf.tidy(() => res.transpose([0, 2, 1]).squeeze()); // transpose main result


        //  바운딩 박스들 얻기 [y1, x1, y2, x2]
        const boxes = tf.tidy(() => {
            const w = transRes.slice([0, 2], [-1, 1]);
            const h = transRes.slice([0, 3], [-1, 1]);
            const x1 = tf.sub(transRes.slice([0, 0], [-1, 1]), tf.div(w, 2)); //x1
            const y1 = tf.sub(transRes.slice([0, 1], [-1, 1]), tf.div(h, 2)); //y1
            return tf
                .concat(
                    [
                        y1,
                        x1,
                        tf.add(y1, h), //y2
                        tf.add(x1, w), //x2
                    ],
                    1
                ) // [y1, x1, y2, x2]
                .squeeze(); // [n, 4]
        });

        // 점수(신뢰도)와 클래스 명 가져오기
        const [scores, classes] = tf.tidy(() => {
            const rawScores = transRes.slice([0, 4], [-1, numClass]).squeeze(); // [n, 1]
            return [rawScores.max(1), rawScores.argMax(1)];
        });

        // Tensorflow.js에서 제공하는 NMS 함수로 중복되거나 겹치는 객체 박스를 제거합니다.
        const nms = await tf.image.nonMaxSuppressionAsync(boxes, scores, 500, 0.45, scoreThreshold); // do nms to filter boxes
        const detReady = tf.tidy(() =>
            tf.concat(
                [
                    boxes.gather(nms, 0),
                    scores.gather(nms, 0).expandDims(1),
                    classes.gather(nms, 0).expandDims(1),
                ],
                1 // axis
            )
        );

        // 박스를 그리기 위한 변수
        const toDraw = [];
        let value = {};

        for (let i = 0; i < detReady.shape[0]; i++) {
            const rowData = detReady.slice([i, 0], [1, 6]);
            let [y1, x1, y2, x2, score, label] = rowData.dataSync(); // [y1, x1, y2, x2, score, label]
            const color = colors.get(label); // get label color
            const upSampleBox = [
                Math.floor(y1 * yRatio), // y
                Math.floor(x1 * xRatio), // x
                Math.round((y2 - y1) * yRatio), // h
                Math.round((x2 - x1) * xRatio), // w
            ]; // upsampled box 전처리 됐던 비율에 맞춰서 다시 업샘플링 

            toDraw.push({
                box: upSampleBox,
                score: score,
                class: label,
                label: labels[label],
                color: color,
            }); // toDraw의 내용으로 캔버스에 바운딩 박스를 그림

            // score 갱신
            if (value.hasOwnProperty(labels[label])) {
                if (value[labels[label]] < score) {
                    value[labels[label]] = {
                        score: score,
                        color: color,
                    };
                }
            } else {
                value[labels[label]] = {
                    score: score,
                    color: color,
                };
            }

            tf.dispose([rowData]); // 사용하지 않는 텐서를 해제하여 메모리를 확보
        }
        setDict(value);
        console.log(value);

        const ctx = canvasRef.getContext("2d");
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); // 캔버스 초기화
        renderBoxes(ctx, toDraw); // 캔버스에 바운딩 박스를 그림



        tf.engine().endScope(); // end of scoping
    };


    // ----------------------------------------------------------------------------------------

    const [img, setImg] = useState(null);
    const webcamRef = useRef(null);
    const imageElement = new Image();
    const inputImageRef = useRef(null);
    const [selectedClassBar, setSelectedClassBar] = useState(null);
    const [open, setOpen] = useState(false); // Dialog 열림/닫힘 상태 관리
    // const navigate = useNavigate();

    const videoConstraints = {
        // width: 640,
        // height: 640,
        // facingMode: { exact: "environment" },
        facingMode: "environment",
    };

    const capture = useCallback(() => {
        const imageSrc = webcamRef.current.getScreenshot();
        setImg(imageSrc);
    }, [webcamRef]);

    const classbar = Object.entries(myDict).map(([key, value]) => (
        <div key={key} style={{ margin: "15px 0" }}>
            <ClassBar
                key={key}
                label={key}
                bgcolor={value.color}
                isSelected={key === selectedClassBar}
                completed={value.score}
                onClick={() => handleClassBarClick(key)} />
        </div>
    ));

    const handleResetMyDict = () => {
        setMyDict({}); // 초기화
    };

    const handleClassBarClick = (key) => {
        // Do something with the key, such as logging it or using it in some way.
        console.log(`ClassBar with key "${selectedClassBar}" was clicked.`);
        setSelectedClassBar(key);
    }

    const handleClose = () => {
        setOpen(false); // Dialog 닫기
    };

    const handleSetting = () => {
        setSettingVisible(!settingVisible);
    };

    const newScoreThreshold = (event, newValue) => {
        setScoreThreshold(newValue);
        console.log(newValue);
    };


    // const handleButtonClick = () => {
    //     if (selectedClassBar === null) {
    //         if (Object.keys(myDict).length === 0) {
    //             alert("인식된 꽃이 없습니다. 다시 촬영해주세요.");
    //         }
    //         else if (Object.keys(myDict).length === 1) {
    //             setSelectedClassBar(Object.keys(myDict)[0]);
    //             setOpen(true);
    //         }
    //         else {
    //             alert("인식된 꽃들 중 하나를 선택해주세요.");
    //         }
    //     }
    //     else {
    //         setOpen(true);
    //     }
    // };

    // const goShoppingPage = () => {
    //     if (selectedClassBar === null) {
    //         if (Object.keys(myDict).length === 0) {
    //             alert("인식된 꽃이 없습니다. 다시 촬영해주세요.");
    //         }
    //         else if (Object.keys(myDict).length === 1) {
    //             navigate(`/naverShopping/${Object.keys(myDict)[0]}`)
    //         }
    //         else {
    //             alert("인식된 꽃들 중 하나를 선택해주세요.");
    //         }
    //     }
    //     else {
    //         navigate(`/naverShopping/${selectedClassBar}`)
    //     }
    // };

    return (
        <div className="Main">
            {loading.loading && <LinearWithValueLabel value={parseFloat((loading.progress * 100).toFixed(2))} />}
            <div className="header">
                <p className="Main-primary-subheading">
                    &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;꽃 찾아보기
                    <Button size="small"><SettingsIcon fontSize="small" color="action" onClick={handleSetting} /></Button>
                </p>
                <h1>YOLOv8 모델을 사용한 꽃 탐지</h1>
                <p>꽃 사진이나 웹캠을 통해 AI가 꽃을 찾아 알려드립니다.</p>
                <p>아래 옵션 중 하나를 선택해서 시작하세요!</p>
            </div>
            <div className="bg-content">
                <div className="content">
                    {img === null ? (
                        <>
                            <Webcam
                                audio={false}
                                mirrored={false}
                                // height={640}
                                // width={640}
                                ref={webcamRef}
                                screenshotFormat="image/jpeg"
                                videoConstraints={videoConstraints}
                            />
                        </>
                    ) : (
                        <>
                            <img
                                src={img}
                                alt="screenshot"
                                // ref={imageRef}
                                // onLoad={() => detectFrame(imageElement, model, canvasRef.current)}
                                onLoad={(e) => {
                                    // const width = e.target.width;
                                    // const height = e.target.height;
                                    // console.log(`폭: ${width}, 높이: ${height}`);
                                    imageElement.src = e.target.src;
                                    // console.log(imageElement);
                                    detectFrame(imageElement, model, canvasRef.current)
                                }}
                            />
                            <canvas width={model.inputShape[1]} height={model.inputShape[2]} ref={canvasRef} />
                        </>
                    )}
                </div>
                <div className="button-set">
                    {img === null ? (
                        <Button 
                            variant="contained" 
                            color="error" 
                            style={{ marginRight: "5px", width: '50%', wordBreak:"keep-all", height: "5rem"}} 
                            onClick={capture}
                            startIcon={<CameraAlt />}
                        >
                        캡쳐</Button>
                    ) : (
                        <Button 
                            variant="contained" 
                            color="error" 
                            style={{ marginRight: "5px", width: '50%', wordBreak:"keep-all", height: "5rem"}} 
                            onClick={() => {
                                setImg(null);
                                handleResetMyDict()
                            }}
                            startIcon={<CameraAlt />}
                            >촬영</Button>
                    )}
                    <input
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={(e) => {
                            const selectedFile = e.target.files[0];
                            if (selectedFile) {
                                //   handleResetMyDict();
                                console.log(selectedFile);
                                handleResetMyDict();
                                setSelectedClassBar(null);
                                const url = URL.createObjectURL(selectedFile); // Blob URL 생성
                                setImg(url);
                                //   imageRef.current.src = url;

                                //   imageRef.current.style.display = "block"; 
                                //   setStreaming("image"); 
                            }
                        }}
                        ref={inputImageRef}
                    />
                    <Button
                        variant="contained"
                        style={{ marginRight: "5px", width: '50%', height: "5rem"}}
                        size="large"
                        onClick={() => { inputImageRef.current.click(); }}
                        width="50%"
                        startIcon={<InsertPhoto />}
                    >이미지 선택</Button>
                    {/* <Button variant="contained" size="small" style={{ marginRight: "5px" }} color="success" onClick={handleButtonClick}>꽃 정보</Button>
                    <Button variant="contained" size="small" color="success" onClick={goShoppingPage}>모종 검색</Button> */}
                </div>
                <div className="classbar">
                    {classbar}
                </div>
            </div>
            {settingVisible && (
                <Box sx={{ width: '75%', maxWidth: 500, alignItems: 'center' }}>
                    <Slider
                        aria-label="ScoreThreshold"
                        defaultValue={scoreThreshold}
                        valueLabelDisplay="auto"
                        step={0.05}
                        marks
                        min={0.5}
                        max={0.95}
                        onChange={newScoreThreshold}
                    />
                    <p style={{
                        textAlign: "center",
                        color: "#000000",
                        fontWeight: "bold",
                    }} >ScoreThreshold: {scoreThreshold}</p>
                    <p style={{
                        textAlign: "center",
                        marginBottom: "1rem",
                        color: "#C00000",
                        fontWeight: "bold",
                        wordBreak: "keep-all"
                    }} >* ScoreThreshold 값이 1에 가까울수록 더 정확한 꽃만 탐지합니다.</p>
                </Box>
            )}
            <Dialog
                open={open}
                onClose={handleClose}
                maxWidth="lg"
            >
                <DialogContent>
                    <SearchResult key={selectedClassBar} label={selectedClassBar} />
                </DialogContent>
                <DialogActions>
                    <Button
                        variant="contained"
                        color="success"
                        autoFocus onClick={handleClose}>
                        닫기
                    </Button>
                </DialogActions>
            </Dialog>
        </div>
    );


}

export default Main;