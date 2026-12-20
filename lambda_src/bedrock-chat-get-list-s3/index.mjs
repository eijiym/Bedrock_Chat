import json
import os
import boto3
from botocore.exceptions import ClientError

s3 = boto3.client('s3')
BUCKET_NAME = os.environ['S3_BUCKET_NAME']

def lambda_handler(event, context):
  try:
    body_str = event.get('body') or '{}'
    request_body = json.loads(body_str)
    user_id = request_body.get('userid')

    if not user_id:
      return {
        'statusCode': 400,
        'headers': {
          'Access-Control-Allow-Origin': '*',
          'Content-Type': 'application/json'
        },
        'body': json.dumps({'message': 'Missing required parameter: userid'})
      }

    prefix = f"{user_id}/turn_1/"

    response = s3.list_objects_v2(
      Bucket=BUCKET_NAME,
      Prefix=prefix
    )

    #if 'Contents' not in response:
    #  return {
    #    'statusCode': 404,
    #    'body': json.dumps({'message': 'No data'}, ensure_ascii = False)
    #  }

    contents = response.get('Contests', [])

    session_list = []

    for obj in contents:
      file_key = obj['Key']

      if file_key.endswith('/'):
        continue

      file_obj = s3.get_object(Bucket=BUCKET_NAME, Key=file_key)
      file_content = file_obj['Body'].read().decode('utf-8')
      data = json.loads(file_content)
      
      session_list.append(data)

    session_list.sort(key=lambda x: x.get('createdAt', ''), reverse=True)
  
    return {
      'statusCode': 200,
      'headers': {
          'Access-Control-Allow-Origin': '*',
          'Content-Type': 'application/json'
      },
      'body': json.dumps({
          'sessions': session_list
      }, ensure_ascii=False)
    }
  except ClientError as e:
    print(f"AWS ClientError: {e}")
    return {
        'statusCode': 500,
        'headers': {
            'Access-Control-Allow-Origin': '*',
            'Content-Type': 'application/json'
        },
        'body': json.dumps({'message': 'S3へのアクセスに失敗しました'}, ensure_ascii=False)
    }
  except Exception as e:
    print(f"Unexpected Error: {e}")
    return {
        'statusCode': 500,
        'headers': {
            'Access-Control-Allow-Origin': '*',
            'Content-Type': 'application/json'
        },
        'body': json.dumps({'message': 'サーバー内部エラーが発生しました'}, ensure_ascii=False)
  }